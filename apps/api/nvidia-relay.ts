import type {FastifyInstance,FastifyReply} from "fastify";
import {Readable} from "node:stream";
import type {PoolClient} from "pg";
import {pool} from "./db";
import profile from "../../packages/browser-adapter/nvidia-profile.json" with {type:"json"};

const permittedTools=new Set(["website_list_contracts","website_get_evidence","evidence_specialist","v1_supplier_v1","v2_supplier_v2","v3_supplier_v3","logistics","website_get_supplier_quote","website_get_supplier_inventory","website_get_compliance_status","render_cruse"]);
const lockId=273883;
const maxTokens=1024;
type JsonObject=Record<string,unknown>;
const object=(value:unknown):value is JsonObject=>!!value&&typeof value==="object"&&!Array.isArray(value);

function validMessage(value:unknown){
  if(!object(value)||!["system","user","assistant","tool"].includes(String(value.role)))return false;
  if(value.content!==undefined&&value.content!==null&&typeof value.content!=="string")return false;
  if(value.content===undefined&&value.role!=="assistant")return false;
  if(value.name!==undefined&&typeof value.name!=="string")return false;
  if(value.tool_call_id!==undefined&&typeof value.tool_call_id!=="string")return false;
  if(value.tool_calls!==undefined&&value.tool_calls!==null){
    if(!Array.isArray(value.tool_calls)||value.tool_calls.length>12||value.tool_calls.some(call=>!object(call)||call.type!=="function"||typeof call.id!=="string"||!object(call.function)||!permittedTools.has(String(call.function.name))||typeof call.function.arguments!=="string"))return false;
  }
  return true;
}

export function nvidiaRequest(value:unknown){
  if(!object(value)||value.model!==profile.model||value.stream!==true||!Array.isArray(value.messages)||value.messages.length<1||value.messages.length>32||!value.messages.every(validMessage))return null;
  const tools=value.tools;
  if(tools!==undefined&&(!Array.isArray(tools)||tools.length>12||tools.some(tool=>!object(tool)||tool.type!=="function"||!object(tool.function)||!permittedTools.has(String(tool.function.name))||!object(tool.function.parameters))))return null;
  const messages=value.messages.map(message=>Object.fromEntries(Object.entries(message).filter(([name])=>["role","content","name","tool_call_id","tool_calls"].includes(name))));
  return {model:profile.model,messages,stream:true,max_tokens:maxTokens,reasoning_effort:"low",seed:0,...(Array.isArray(tools)&&tools.length?{tools}:{} )};
}

function dailyLimit(){
  const configured=Number(process.env.RELAYPROOF_NVIDIA_DAILY_LIMIT??30);
  return Number.isInteger(configured)&&configured>0?Math.min(configured,60):30;
}
const enabled=()=>process.env.RELAYPROOF_NVIDIA_RELAY_ENABLED==="1"&&!!process.env.NVIDIA_API_KEY?.trim();

function error(reply:FastifyReply,status:number,message:string){
  return reply.code(status).type("text/plain; charset=utf-8").send(message);
}

export function registerNvidiaRelay(app:FastifyInstance){
  const origins=new Set([process.env.RELAYPROOF_WEB_ORIGIN??"http://127.0.0.1:4173",process.env.RELAYPROOF_SUPPLIER_ORIGIN??"http://localhost:4174",process.env.RELAYPROOF_LOGISTICS_ORIGIN??"http://localhost:4175"]);
  function cors(origin:string|undefined,reply:FastifyReply){
    if(origin&&origins.has(origin)){
      reply.header("Access-Control-Allow-Origin",origin).header("Vary","Origin");
      return true;
    }
    return false;
  }
  app.options(profile.relayPath+"/chat/completions",async(request,reply)=>{
    if(!cors(request.headers.origin,reply))return error(reply,403,"Origin is outside the configured demo scope.");
    return reply.header("Access-Control-Allow-Methods","POST, OPTIONS").header("Access-Control-Allow-Headers","Content-Type").code(204).send();
  });
  app.get(profile.relayPath+"/models",async(request,reply)=>{
    cors(request.headers.origin,reply);
    return {data:[{id:profile.model,object:"model"}]};
  });
  app.get(profile.relayPath+"/status",async(request,reply)=>{
    cors(request.headers.origin,reply);
    const count=await pool.query<{requests:number}>("SELECT requests FROM nim_relay_usage WHERE day=(now() AT TIME ZONE 'UTC')::date");
    return {enabled:enabled(),model:profile.model,remaining:enabled()?Math.max(0,dailyLimit()-(count.rows[0]?.requests??0)):0,dailyLimit:dailyLimit()};
  });
  app.post(profile.relayPath+"/chat/completions",{bodyLimit:48*1024,config:{rateLimit:{max:12,timeWindow:"1 minute"}}},async(request,reply)=>{
    if(!cors(request.headers.origin,reply))return error(reply,403,"Origin is outside the configured demo scope.");
    if(request.headers.authorization)return error(reply,403,"This relay never accepts visitor API keys.");
    if(!enabled())return error(reply,503,"The NVIDIA demo allowance is disabled. Use your own configured model router or the recorded demo.");
    const body=nvidiaRequest(request.body);
    if(!body)return error(reply,400,"Only the pinned Kimi model and the synthetic text/tool scope are accepted.");
    let client:PoolClient|undefined;
    let locked=false,streaming=false;
    const controller=new AbortController();
    async function release(){
      if(!client)return;
      const connection=client;client=undefined;
      try{if(locked)await connection.query("SELECT pg_advisory_unlock($1)",[lockId]);connection.release();}
      catch{connection.release(true);}
    }
    try{
      client=await pool.connect();
      const claim=await client.query<{locked:boolean}>("SELECT pg_try_advisory_lock($1) AS locked",[lockId]);
      locked=claim.rows[0]?.locked===true;
      if(!locked)return error(reply,429,"One NVIDIA request is already running. Try again in a moment.");
      const usage=await client.query("INSERT INTO nim_relay_usage(day,requests) VALUES((now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(day) DO UPDATE SET requests=nim_relay_usage.requests+1 WHERE nim_relay_usage.requests<$1 RETURNING requests",[dailyLimit()]);
      if(!usage.rowCount)return error(reply,429,"Today's NVIDIA demo allowance is used up. Try the recorded demo.");
      reply.raw.once("close",()=>controller.abort());
      const response=await fetch(profile.router+"/chat/completions",{
        method:"POST",headers:{Authorization:"Bearer "+process.env.NVIDIA_API_KEY!.trim(),"Content-Type":"application/json",Accept:"text/event-stream"},
        body:JSON.stringify(body),redirect:"error",signal:AbortSignal.any([AbortSignal.timeout(60000),controller.signal])
      });
      if(!response.ok||response.status!==200||!response.body||!response.headers.get("content-type")?.includes("text/event-stream")){
        await response.body?.cancel().catch(()=>{});
        const status=[429,502,503,504].includes(response.status)?response.status:502;
        return error(reply,status,"NVIDIA could not complete the pinned model request. No alternative model was attempted.");
      }
      const stream=Readable.fromWeb(response.body as import("node:stream/web").ReadableStream<Uint8Array>);
      streaming=true;
      stream.once("close",()=>void release());
      stream.once("end",()=>void release());
      reply.raw.once("close",()=>{controller.abort();stream.destroy();});
      return reply.type("text/event-stream").header("Cache-Control","no-store").send(stream);
    }catch{
      return error(reply,502,"The NVIDIA gateway could not finish. No automatic retry was made.");
    }finally{
      if(!streaming)await release();
    }
  });
}
