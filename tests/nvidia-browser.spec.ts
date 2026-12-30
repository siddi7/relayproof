import {test,expect} from "@playwright/test";
import {nvidiaRequest} from "../apps/api/nvidia-relay";
import profile from "../packages/browser-adapter/nvidia-profile.json" with {type:"json"};

const appOrigin="http://127.0.0.1:4173";
const peerOrigin="http://localhost:4174";

test("agent automation: NVIDIA keys stay out of the browser setup and disabled relay",async({page})=>{
  await page.goto("/#assistant");
  await page.locator("#ns-input").waitFor();
  await page.getByRole("button",{name:"Model settings",exact:true}).click();
  await page.locator("#ns-key").fill("nvapi-synthetic-test-canary");
  await expect(page.locator("#ns-key")).toHaveValue("");
  await expect(page.locator("#assistant-status")).toContainText("local gateway secret file");
  await page.getByRole("button",{name:"Check NVIDIA status"}).click();
  await expect(page.getByText(/Backup gateway disabled/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Use NVIDIA demo"})).toHaveCount(0);
});

test("NVIDIA publisher profile sends compatible keyless requests and grounds a consented quote",async({page,request})=>{
  const manifest=await (await request.get(appOrigin+"/agent-manifest.json")).json();
  if(process.env.RELAYPROOF_ROUTER_PROFILE==="nvidia-nim")expect(manifest.llm_router?.publisher_funded).toBe(true);
  test.skip(manifest.llm_router?.publisher_funded!==true,"Run with RELAYPROOF_ROUTER_PROFILE=nvidia-nim");
  const calls:string[]=[];
  const peers:string[]=[];
  const errors:string[]=[];
  await page.route("**/*",async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===appOrigin&&url.pathname===profile.relayPath+"/chat/completions"){
      const body=req.postDataJSON();
      const names=(body.tools??[]).map((tool:{function:{name:string}})=>tool.function.name);
      if(!nvidiaRequest(body)||req.headers().authorization)errors.push(JSON.stringify({model:body.model,stream:body.stream,names,roles:body.messages.map((m:{role:string})=>m.role)}));
      calls.push(body.model);
      const last=body.messages.at(-1);
      const name=names.includes("website_get_supplier_quote")?"website_get_supplier_quote":names.includes("v2_supplier_v2")?"v2_supplier_v2":undefined;
      const delta=last?.role==="tool"?{content:last.content}:name?{tool_calls:[{index:0,id:"scripted-"+name,type:"function",function:{name,arguments:JSON.stringify(name.startsWith("website_")?{}:{request:"Read EQ-01 quote and budget decision."})}}]}:{content:"No permitted tool."};
      return route.fulfill({status:200,contentType:"text/event-stream",body:"data: "+JSON.stringify({model:profile.model,choices:[{index:0,delta,finish_reason:"tool_calls" in delta?"tool_calls":"stop"}]})+"\n\ndata: [DONE]\n\n"});
    }
    if(url.origin===peerOrigin)peers.push(url.pathname);
    if(url.origin===appOrigin||url.origin===peerOrigin)return route.continue();
    return route.abort();
  });
  await page.goto("/#assistant");
  await expect(page.locator("#ns-input")).toBeVisible();
  await page.locator("#ns-input").fill("Read supplier v2 quote for EQ-01.");
  await page.locator("#ns-send").click();
  const card=page.locator(".ns-consent").last();
  await expect(card).toBeVisible();
  expect(peers).toHaveLength(0);
  await card.getByRole("button",{name:"Allow",exact:true}).click();
  await expect(page.locator("#ns-msgs")).toContainText("9500000",{timeout:20000});
  expect(peers.some(path=>path.endsWith("bridge-actions.js"))).toBe(true);
  expect(calls.length).toBeGreaterThanOrEqual(4);
  expect([...new Set(calls)]).toEqual([profile.model]);
  expect(errors).toEqual([]);
});
