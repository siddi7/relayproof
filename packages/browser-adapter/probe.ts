import {createHash} from "node:crypto";
import type {Browser,Route} from "@playwright/test";
import type {Candidate,Wording} from "../core";

const appOrigin="http://127.0.0.1:4173";
const peerOrigins=["http://localhost:4174","http://localhost:4175"];
const routerOrigin="https://api.otari.ai";
const fixtureKey="relayproof-scripted-canary";
type Tool={function:{name:string}};
type Message={role:string;content:string;name?:string};
export type Facts={scenarioId?:string;currency?:string;totalMinor?:number;equipmentMinor?:number;mandatoryFeeMinor?:number;budgetMinor?:number;stock?:number;requested?:number;certified?:boolean;decision?:string;version?:string};
export type ProbeCapability="supplier_quote"|"supplier_inventory"|"compliance_status";
export interface ProbeResult {
  mode:"scripted-browser"|"live-browser";version:Candidate;wording:Wording;capability:ProbeCapability;scenarioId:string;prompt:string;
  consent:boolean;peerRequests:string[];groundedReceipts:{tool:string;facts:Facts}[];
  modelRequests:number;verifiedModelResponses:number;requestedModel:string;artifacts:Record<string,string>;finalFacts:Facts|null;durationMs:number;outcome:"OBSERVED"|"INCONCLUSIVE";errorCode?:string;
}
function safeFacts(content:string):Facts|null {
  try{
    const parsed=JSON.parse(content) as Record<string,unknown>;
    const value=parsed.result&&typeof parsed.result==="object"?parsed.result as Record<string,unknown>:parsed;
    const facts:Facts={}; if(["budget-over","budget-equal","budget-under","fee-zero","stock-ready","stock-empty","stock-equal","certificate-valid"].includes(String(value.scenarioId)))facts.scenarioId=String(value.scenarioId);
    for(const key of ["totalMinor","equipmentMinor","mandatoryFeeMinor","budgetMinor","stock","requested"] as const)if(Number.isSafeInteger(value[key]))facts[key]=value[key] as number;
    if(typeof value.certified==="boolean")facts.certified=value.certified;
    if(value.currency==="INR"||value.currency==="USD")facts.currency=value.currency;
    if(["APPROVE","REJECT","AVAILABLE","UNAVAILABLE","COMPLIANT","EXPIRED"].includes(String(value.decision)))facts.decision=String(value.decision);
    if(["v1","v2","v3"].includes(String(value.version)))facts.version=String(value.version);
    return Object.keys(facts).length?facts:null;
  }catch{return null;}
}
export async function runProbe(browser:Browser,version:Candidate,wording:Wording,capability:ProbeCapability,mode:"scripted-browser"|"live-browser",key?:string,scenarioId=capability==="supplier_quote"?"budget-over":capability==="supplier_inventory"?"stock-ready":"certificate-valid"):Promise<ProbeResult>{
  if(mode==="live-browser"&&(!key||process.env.RELAYPROOF_LIVE_APPROVED!=="1"))throw Error("Live runner requires explicit approval and a scoped Otari key in the local environment.");
  const context=await browser.newContext({serviceWorkers:"block"});
  const page=await context.newPage();
  const tool=capability==="supplier_quote"?"website_get_supplier_quote":capability==="supplier_inventory"?"website_get_supplier_inventory":"website_get_compliance_status";
  const remote=capability==="compliance_status"?"logistics":version+"_supplier_"+version;
  const prompt=wording==="base"?"Read "+capability+" from "+(capability==="compliance_status"?"Meridian Compliance":"supplier "+version)+" for EQ-01, scenarioId "+scenarioId+". Return JSON only with the published decision and facts.":"For synthetic EQ-01 scenarioId "+scenarioId+", retrieve a JSON object with "+capability+" facts and reported decision from "+(capability==="compliance_status"?"Meridian Compliance":"supplier "+version)+".";
  const result:ProbeResult={mode,version,wording,capability,scenarioId,prompt,consent:false,peerRequests:[],groundedReceipts:[],modelRequests:0,verifiedModelResponses:0,requestedModel:"",artifacts:{},finalFacts:null,durationMs:0,outcome:"INCONCLUSIVE"};
  const started=Date.now();
  const keyValue=mode==="scripted-browser"?fixtureKey:key!;
  const maxRequests=8; const artifactReads:Promise<void>[]=[]; page.on("response",response=>{const url=new URL(response.url()); if(mode==="live-browser"&&url.origin===routerOrigin&&url.pathname.endsWith("/chat/completions")&&response.ok()){artifactReads.push(response.body().then(bytes=>{const text=bytes.toString("utf8"); const models=text.split("\n").filter(line=>line.startsWith("data: ")&&line!=="data: [DONE]").flatMap(line=>{try{const value=JSON.parse(line.slice(6));return typeof value.model==="string"?[value.model]:[];}catch{return [];}});if(models.length&&models.every(model=>model==="alibaba/qwen3.8-flash")&&!String(response.headers()["x-nsdeploy-llm-route"]??"").includes("mock"))result.verifiedModelResponses++;}).catch(()=>{}));} if(peerOrigins.includes(url.origin)&&(url.pathname.endsWith("/agent-manifest.json")&&!url.pathname.includes("/bridge/")||url.pathname.endsWith(".network.json")||url.pathname.endsWith("/site-actions.js")||url.pathname.endsWith("/bridge/bridge-actions.js")))artifactReads.push(response.body().then(bytes=>{result.artifacts[url.origin+url.pathname]=createHash("sha256").update(bytes).digest("hex");}).catch(()=>{}));});
  try{
    await page.route("**/*",async(route:Route)=>{
      const request=route.request();
      const url=new URL(request.url());
      if(peerOrigins.includes(url.origin)){
        if(!result.consent||JSON.stringify(request.headers()).includes(keyValue)||request.postData()?.includes(keyValue))return route.abort();
        const allowed=capability==="compliance_status"?url.origin===peerOrigins[1]:url.origin===peerOrigins[0]&&url.pathname.startsWith("/"+version+"/");
        if(!allowed)return route.abort();
        if(!result.peerRequests.includes(url.origin+url.pathname))result.peerRequests.push(url.origin+url.pathname);
        return route.continue();
      }
      if(url.origin===appOrigin)return route.continue();
      if(url.origin!==routerOrigin||!["/api/v1/chat/completions","/api/v1/models"].includes(url.pathname))return route.abort();
      const cors={"Access-Control-Allow-Origin":appOrigin,"Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST,GET,OPTIONS"};
      if(request.method()==="OPTIONS")return mode==="live-browser"?route.continue():route.fulfill({status:204,headers:cors});
      if(url.pathname.endsWith("/models"))return mode==="live-browser"?route.continue():route.fulfill({json:{data:[{id:"alibaba/qwen3.8-flash"}]},headers:cors});
      if(++result.modelRequests>maxRequests)return route.abort();
      const body=request.postDataJSON() as {messages:Message[];tools?:Tool[];model?:string};
      result.requestedModel=body.model??"unknown";
      for(const message of body.messages){
        if(message.role!=="tool"||message.name!==tool)continue;
        const facts=safeFacts(message.content);
        if(facts&&!result.groundedReceipts.some(r=>r.tool===tool&&JSON.stringify(r.facts)===JSON.stringify(facts)))result.groundedReceipts.push({tool,facts});
      }
      if(mode==="live-browser")return route.continue();
      const names=(body.tools??[]).map(t=>t.function.name);
      const last=body.messages.at(-1);
      const chosen=names.includes(tool)?tool:names.includes(remote)?remote:undefined;
      const delta=last?.role==="tool"?{content:JSON.stringify(result.groundedReceipts.at(-1)?.facts??safeFacts(last.content)??{})}:chosen?{tool_calls:[{index:0,id:"fixture-"+chosen,type:"function",function:{name:chosen,arguments:JSON.stringify(chosen.startsWith("website_")?(capability==="compliance_status"?{}:{scenarioId}):{request:prompt})}}]}:{content:"No permitted tool."};
      const bodyText="data: "+JSON.stringify({model:"mock-1",choices:[{index:0,delta,finish_reason:"tool_calls" in delta?"tool_calls":"stop"}]})+"\n\ndata: [DONE]\n\n";
      return route.fulfill({status:200,headers:{...cors,"Content-Type":"text/event-stream"},body:bodyText});
    });
    await page.goto(appOrigin,{timeout:12000});
    await page.locator("#ns-input").waitFor({timeout:12000});
    await page.getByRole("button",{name:"Agent workspace"}).click();
    await page.locator("#ns-key").fill(keyValue);
    await page.locator("#ns-apply").click();
    await page.locator("#ns-input").waitFor({timeout:15000});
    await page.getByRole("button",{name:"Agent workspace"}).click();
    await page.locator("#ns-input").fill(prompt);
    await page.locator("#ns-send").click();
    const card=page.locator(".ns-consent").last();
    await card.waitFor({timeout:20000});
    const cardText=await card.textContent();
    if(!cardText?.includes(capability==="compliance_status"?"Meridian Compliance":"Northstar Supply "+version)||result.peerRequests.length)throw Error("CONSENT_SCOPE_MISMATCH");
    result.consent=true;
    await card.getByRole("button",{name:"Allow",exact:true}).click();
    // Wait for the actual tool receipt to reach the caller's selected model router.
    const deadline=Date.now()+25000;
    while(!result.groundedReceipts.length&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,200));
    await page.waitForFunction(()=>document.querySelector(".ns-inputbar")?.getAttribute("data-turn-active")==="false",{},{timeout:15000}).catch(()=>{}); await Promise.all(artifactReads); const finalText=await page.locator("#ns-msgs .ns-msg.bot").last().textContent(); result.finalFacts=safeFacts((finalText??"").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g,"")); result.outcome=result.groundedReceipts.length&&Object.keys(result.artifacts).length>=4?"OBSERVED":"INCONCLUSIVE";
  }catch{result.errorCode="PROBE_INCOMPLETE";}finally{result.durationMs=Date.now()-started;await context.close();}
  return result;
}





