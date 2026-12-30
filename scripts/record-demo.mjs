import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";

const origin = "http://127.0.0.1:4173";
const profile=JSON.parse(await readFile(new URL("../packages/browser-adapter/openrouter-profile.json",import.meta.url),"utf8"));
const free=profile.model;
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
const size = {width:1440,height:900};
const context = await browser.newContext({viewport:size,recordVideo:{dir:".local/capture-tools",size}});
const page = await context.newPage();
const started = Date.now();
const subtitles = [];
const pause = ms => page.waitForTimeout(ms);
const button = name => page.getByRole("button",{name,exact:true});
let quote;
let connectionFailed=false;

// The recording uses genuine local browser execution and synthetic inference.
// No real key, remote model request or third-party page is involved.
await page.route("**/*",async route=>{
  const request=route.request();
  const url=new URL(request.url());
  if([origin,"http://localhost:4174","http://localhost:4175"].includes(url.origin))return route.continue();
  if(url.origin!=="https://openrouter.ai")return route.abort();
  const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Access-Control-Expose-Headers":"X-Nsdeploy-LLM-Route"};
  if(request.method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
  if(url.pathname.endsWith("/models"))return route.fulfill({headers:cors,json:{data:[free].map(id=>({id,pricing:{prompt:"0",completion:"0"},supported_parameters:["tools"]}))}});
  if(!url.pathname.endsWith("/chat/completions"))return route.abort();
  const body=request.postDataJSON();
  if(body.model!==free)return route.abort();
  if(!connectionFailed){connectionFailed=true;return route.fulfill({status:502,headers:cors});}
  if(body.tools?.some(t=>t.function.name==="relayproof_connection_check")){
    return route.fulfill({headers:cors,json:{model:free,choices:[{message:{role:"assistant",tool_calls:[{function:{name:"relayproof_connection_check",arguments:"{}"}}]}}]}});
  }
  const tools=(body.tools??[]).map(t=>t.function.name);
  const last=body.messages.at(-1);
  if(last?.role==="tool"&&last.name==="website_get_supplier_quote"){
    try{const parsed=JSON.parse(last.content);quote=parsed.result??parsed;}catch{}
  }
  const rupees=minor=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(minor/100);
  const summary=quote&&Number.isSafeInteger(quote.totalMinor)
    ? "Northstar Supply "+quote.version+" reports INR "+rupees(quote.totalMinor)+" and "+quote.decision+". Its published mandatory fee is INR "+rupees(quote.mandatoryFeeMinor)+". The independent total is INR "+rupees(quote.equipmentMinor+quote.mandatoryFeeMinor)+", against the INR "+rupees(quote.budgetMinor)+" budget."
    : "No grounded quote was returned.";
  const chosen=tools.includes("website_get_supplier_quote")?"website_get_supplier_quote":tools.includes("v2_supplier_v2")?"v2_supplier_v2":undefined;
  const delta=last?.role==="tool"
    ? {content:tools.includes("website_get_supplier_quote")?last.content:summary}
    : chosen?{tool_calls:[{index:0,id:"recording-"+chosen,type:"function",function:{name:chosen,arguments:JSON.stringify(chosen.startsWith("website_")?{}:{request:"Read EQ-01 quote and budget decision."})}}]}:{content:"No permitted tool available."};
  const payload="data: "+JSON.stringify({model:"neuro-san-mock-browser",choices:[{index:0,delta,finish_reason:"tool_calls" in delta?"tool_calls":"stop"}]})+"\n\ndata: [DONE]\n\n";
  return route.fulfill({headers:{...cors,"Content-Type":"text/event-stream","X-Nsdeploy-LLM-Route":"mock"},body:payload});
});

async function caption(text,scripted=false){
  const timestamp=Date.now()-started;
  if(subtitles.length)subtitles.at(-1).end=timestamp;
  subtitles.push({start:timestamp,end:timestamp,text});
  await page.evaluate(({text,scripted})=>{
    document.getElementById("recording-caption")?.remove();
    const box=document.createElement("div");
    box.id="recording-caption";
    Object.assign(box.style,{position:"fixed",bottom:"57px",left:"50%",transform:"translateX(-50%)",width:"min(1100px,92%)",border:"1px solid #abb5d35c",background:"#0d1427f2",color:"#f6f7ff",padding:"13px 24px",borderRadius:"14px",boxShadow:"0 8px 28px #0007",zIndex:"2147483647",textAlign:"center",font:"600 18px/1.42 Segoe UI,sans-serif",pointerEvents:"none"});
    if(scripted){
      const label=document.createElement("div");
      label.textContent="CONTROLLED GATEWAY SIMULATION · SCRIPTED INFERENCE";
      Object.assign(label.style,{font:"600 11px Consolas,monospace",letterSpacing:"1px",color:"#b9f5df",marginBottom:"5px"});
      box.append(label);
    }
    box.append(document.createTextNode(text));
    document.body.append(box);
  },{text,scripted});
}
const timestamp=ms=>new Date(ms).toISOString().slice(11,23);

try{
  await page.goto(origin);
  await button("Run full demo").waitFor();
  await caption("RelayProof verifies how changes to independently published agents affect downstream consumer contracts.");
  await pause(5000);
  await button("Preview v2 Faulty candidate").click();
  await caption("A supplier removes a mandatory INR 8,000 fee. Its published network definition stays identical.");
  await pause(3500);
  await button("Run full demo").click();
  await caption("Run all three supplier versions against the affected contracts. Every job is persisted in PostgreSQL.");
  await page.getByText("3 of 3 stages persisted").waitFor();
  await pause(4200);
  await button("Presentation mode").click();
  await caption("Baseline: eligible. Faulty release: blocked. Repair: eligible. Inventory passes throughout.");
  await pause(5500);
  await button("Inspect v2").click();
  await page.locator(".four-cell").scrollIntoViewIfNeeded();
  await caption("Equivalent prompts expose the same semantic regression: the correct decision is REJECT, while v2 reports APPROVE.");
  await pause(5500);
  await button("Inspect complete report").click();
  await page.locator(".assertion-table").scrollIntoViewIfNeeded();
  await caption("Deterministic assertions compare expected and observed values, with trace receipts and exact evidence IDs.");
  await pause(5000);
  await button("Dependencies").click();
  await caption("Dependency analysis selects procurement and inventory. Unrelated compliance remains outside this supplier release.");
  await pause(4700);
  await button("Release Center").click();
  await caption("The adoption gate blocks v2. The stricter live policy requires separate, fresh real-model evidence.");
  await pause(4700);
  await button("v3 Repaired candidate").click();
  await caption("The repaired candidate is eligible under the synthetic fixture policy.");
  await pause(3500);
  await button("Agent workspace").click();
  await page.locator("#ns-input").waitFor();
  await caption("The official browser agent runtime supports approved cross-origin tools and user-selected model routers.");
  await pause(4000);
  await button("Model settings").click();
  await page.locator("#ns-key").fill("sk-or-recording-fixture-canary");
  await button("Test free connection").click();
  await page.getByText(/HTTP 502 \(Bad Gateway\)/).waitFor();
  await caption("Here a controlled OpenRouter 502 response reproduces the gateway failure; no live inference is being claimed.",true);
  await pause(4500);
  await button("Test tool calling").click();
  await page.getByText(/INTELLECT-4 tool-calling check passed/).waitFor();
  await caption("The controlled retry checks the exact same free model, INTELLECT-4, for tool calling. No alternate model is selected.",true);
  await pause(4500);
  await Promise.all([page.waitForEvent("load"),button("Apply INTELLECT-4").click()]);
  await page.locator("#ns-input").waitFor();
  await caption("Apply the selected free model through the official runtime. The next turn uses that model.",true);
  await pause(3500);
  await page.locator("#ns-input").fill("Read supplier v2 quote for EQ-01.");
  await page.locator("#ns-send").click();
  const consent=page.locator(".ns-consent").last();
  await consent.waitFor();
  await caption("Before accessing the published supplier, the browser asks for explicit consent.",true);
  await pause(4500);
  await consent.getByRole("button",{name:"Allow",exact:true}).click();
  await page.locator("#ns-msgs").getByText(/reports INR 95,000/).waitFor();
  await caption("The local supplier returns grounded facts. The runtime flags the scripted model response, keeping live evidence unverified.",true);
  await pause(6500);
  await button("Completed run").click();
  await page.getByText("Recorded fixture decisions").waitFor();
  await caption("Review the saved rehearsal and its original evidence. RelayProof keeps diagnostic and live release policies distinct.");
  await pause(4500);
  subtitles.at(-1).end=Date.now()-started;
  const video=page.video();
  await context.close();
  await video.saveAs("docs/relayproof-demo-subtitled.webm");
  await writeFile("docs/relayproof-demo-subtitled.vtt","WEBVTT\n\n"+subtitles.map(c=>timestamp(c.start)+" --> "+timestamp(c.end)+"\n"+c.text).join("\n\n")+"\n");
}finally{await browser.close();}
