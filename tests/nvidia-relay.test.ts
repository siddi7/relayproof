import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import Fastify from "fastify";
import profile from "../packages/browser-adapter/nvidia-profile.json" with {type:"json"};

const state=vi.hoisted(()=>({requests:0,locked:false}));
vi.mock("../apps/api/db",()=>({pool:{
  query:async()=>({rows:[{requests:state.requests}]}),
  connect:async()=>({
    query:async(sql:string,params?:number[])=>{
      if(sql.includes("pg_try_advisory_lock")){
        const locked=!state.locked;
        if(locked)state.locked=true;
        return {rows:[{locked}]};
      }
      if(sql.includes("pg_advisory_unlock")){state.locked=false;return {rows:[{}]};}
      if(sql.includes("INSERT INTO")){
        if(state.requests>=params![0]!)return {rowCount:0};
        return {rowCount:1,rows:[{requests:++state.requests}]};
      }
      throw Error("Unexpected budget query in test");
    },
    release:()=>{}
  })
}}));
import {nvidiaRequest,registerNvidiaRelay} from "../apps/api/nvidia-relay";

const origin="http://127.0.0.1:4173";
const body={model:profile.model,messages:[{role:"user",content:"Check synthetic quote EQ-01."}],stream:true};
const path=profile.relayPath+"/chat/completions";

describe("bounded NVIDIA relay",()=>{
  beforeEach(()=>{
    state.requests=0;state.locked=false;
    vi.stubEnv("RELAYPROOF_WEB_ORIGIN",origin);
    vi.stubEnv("RELAYPROOF_NVIDIA_RELAY_ENABLED","0");
    vi.stubEnv("NVIDIA_API_KEY","");
    vi.stubEnv("RELAYPROOF_NVIDIA_DAILY_LIMIT","1");
  });
  afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});

  it("pins the exact text-only model and bounds the requested completion",()=>{
    expect(nvidiaRequest({...body,model:"other/provider"})).toBeNull();
    expect(nvidiaRequest({...body,messages:[{role:"user",content:[{type:"image_url"}]}]})).toBeNull();
    expect(nvidiaRequest({...body,tools:[{type:"function",function:{name:"arbitrary",parameters:{}}}]})).toBeNull();
    expect(nvidiaRequest({...body,max_tokens:999999,reasoning_effort:"max"})).toMatchObject({model:profile.model,max_tokens:1024,reasoning_effort:"low",stream:true});
  });

  it("refuses cross-origin calls and visitor credentials, and is disabled by default",async()=>{
    const app=Fastify();
    registerNvidiaRelay(app);
    try{
      const fetcher=vi.fn();
      vi.stubGlobal("fetch",fetcher);
      expect((await app.inject({method:"POST",url:path,headers:{origin:"https://unapproved.example"},payload:body})).statusCode).toBe(403);
      expect((await app.inject({method:"POST",url:path,headers:{origin,authorization:"Bearer visitor-test-canary"},payload:body})).statusCode).toBe(403);
      expect((await app.inject({method:"POST",url:path,headers:{origin},payload:body})).statusCode).toBe(503);
      expect((await app.inject(profile.relayPath+"/status")).json()).toMatchObject({enabled:false,remaining:0});
      expect(fetcher).not.toHaveBeenCalled();
    }finally{await app.close();}
  });

  it("uses only the operator credential, enforces one active call and consumes the persistent allowance",async()=>{
    vi.stubEnv("RELAYPROOF_NVIDIA_RELAY_ENABLED","1");
    vi.stubEnv("NVIDIA_API_KEY","synthetic-operator-test-only");
    let output!:ReadableStreamDefaultController<Uint8Array>;
    const stream=new ReadableStream<Uint8Array>({start(controller){output=controller;}});
    const fetcher=vi.fn(async()=>new Response(stream,{headers:{"Content-Type":"text/event-stream"}}));
    vi.stubGlobal("fetch",fetcher);
    const app=Fastify();
    registerNvidiaRelay(app);
    try{
      const first=app.inject({method:"POST",url:path,headers:{origin},payload:body});
      await vi.waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
      const concurrent=await app.inject({method:"POST",url:path,headers:{origin},payload:body});
      expect(concurrent.statusCode).toBe(429);
      const [url,options]=fetcher.mock.calls[0] as unknown as [string,RequestInit];
      expect(url).toBe(profile.router+"/chat/completions");
      expect((options.headers as Record<string,string>).Authorization).toBe("Bearer synthetic-operator-test-only");
      expect(JSON.parse(String(options.body))).toMatchObject({model:profile.model,max_tokens:1024,reasoning_effort:"low"});
      expect(options.redirect).toBe("error");
      output.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));output.close();
      const result=await first;
      expect(result.statusCode).toBe(200);
      expect(result.body).toContain("[DONE]");
      await vi.waitFor(()=>expect(state.locked).toBe(false));
      const exhausted=await app.inject({method:"POST",url:path,headers:{origin},payload:body});
      expect(exhausted.statusCode).toBe(429);
      expect(fetcher).toHaveBeenCalledTimes(1);
    }finally{await app.close();}
  });
});
