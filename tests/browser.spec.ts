import {test,expect,type Page,type Route} from "@playwright/test";
import {mkdir} from "node:fs/promises";
const appOrigin="http://127.0.0.1:4173";
const peerOrigin="http://localhost:4174";
const routerOrigin="https://api.otari.ai";
const fixtureKey="fixture-test-token-not-a-real-key";
test("agent automation: OpenRouter checks the selected free model and reports provider errors",async({page})=>{
  const fakeKey="sk-or-relayproof-test-canary";
  const calls:{url:string; model:string}[]=[];
  let status=429;
  await page.route("https://openrouter.ai/**",async route=>{
    if(route.request().method()==="POST"){
      expect(route.request().headers().authorization).toBe("Bearer "+fakeKey);
      calls.push({url:route.request().url(),model:route.request().postDataJSON().model});
      return route.fulfill({status,json:status===200?{model:"fixture:free",choices:[{message:{role:"assistant",content:"OK"}}]}:{error:{message:"test limit"}}});
    }
    return route.fulfill({json:{data:[]}});
  });
  await page.goto("/#assistant");
  const testButton=page.getByRole("button",{name:"Test free connection"});
  await page.locator("#ns-input").waitFor();
  await page.getByRole("button",{name:"Model settings",exact:true}).click();
  await testButton.click();
  await expect(page.locator("#ns-key")).toBeFocused();
  expect(calls).toHaveLength(0);
  await page.locator("#ns-key").fill(fakeKey);
  await expect(page.locator("#ns-router")).toHaveValue("https://openrouter.ai/api/v1");
  await page.getByRole("button",{name:"Use automatic free router"}).click();
  await expect(page.locator("#ns-model")).toHaveValue("openrouter/free");
  await testButton.click();
  await expect(page.getByText("OpenRouter’s free tier is rate limited. Try later.")).toBeVisible();
  status=200;
  await testButton.click();
  await expect(page.getByText(/returned a free-model completion from fixture:free/)).toBeVisible();
  expect(calls).toEqual(Array(2).fill({url:"https://openrouter.ai/api/v1/chat/completions",model:"openrouter/free"}));
});
test("agent automation: gateway recovery tests only zero-price tool models and applies the successful candidate",async({page})=>{
  const attempts:string[]=[];
  const names=["google/gemma-4-26b-a4b-it:free","google/gemma-4-31b-it:free","nvidia/nemotron-3.5-lightning:free"];
  await page.route("https://openrouter.ai/**",async route=>{
    if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers:{"Access-Control-Allow-Origin":appOrigin,"Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST,GET,OPTIONS"}});
    if(route.request().url().endsWith("/models")){
      return route.fulfill({json:{data:[...names.map(id=>({id,pricing:{prompt:"0",completion:"0"},supported_parameters:["tools"]})),{id:"test/paid:free",pricing:{prompt:"1",completion:"1"},supported_parameters:["tools"]}]}});
    }
    if(route.request().method()!=="POST")return route.abort();
    const request=route.request().postDataJSON();
    attempts.push(request.model);
    if(request.model==="openrouter/free")return route.fulfill({status:502});
    if(request.model===names[0])return route.fulfill({status:503});
    expect(request.model).toBe(names[1]);
    expect(request.tools[0].function.name).toBe("relayproof_connection_check");
    return route.fulfill({json:{model:names[1],choices:[{message:{role:"assistant",tool_calls:[{function:{name:"relayproof_connection_check",arguments:"{}"}}]}}]}});
  });
  await page.goto("/#assistant");
  await page.locator("#ns-input").waitFor();
  await page.getByRole("button",{name:"Model settings",exact:true}).click();
  await page.locator("#ns-key").fill("sk-or-recovery-test-canary");
  await page.getByRole("button",{name:"Use automatic free router"}).click();
  await page.getByRole("button",{name:"Test free connection"}).click();
  await expect(page.getByText(/HTTP 502 \(Bad Gateway\)/)).toBeVisible();
  await page.getByRole("button",{name:"Find working free model"}).click();
  await expect(page.getByText(/Tool-calling check passed/)).toBeVisible();
  await expect(page.locator("#ns-model")).toHaveValue(names[1]!);
  expect(attempts).toEqual(["openrouter/free",names[0],names[1]]);
  await Promise.all([page.waitForEvent("load"),page.getByRole("button",{name:"Apply free model"}).click()]);
  await page.locator("#ns-input").waitFor();
  await expect(page.locator("#ns-model")).toHaveValue(names[1]!);
});
type Tool={function:{name:string}};
type Message={role:string;content:string;name?:string};

async function scriptedRouter(route:Route,preferred:string,model="alibaba/qwen3.8-flash"){
  const url=new URL(route.request().url());
  const cors={"Access-Control-Allow-Origin":appOrigin,"Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Access-Control-Expose-Headers":"X-Nsdeploy-LLM-Route"};
  if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers:cors});
  if(url.pathname.endsWith("/models"))return route.fulfill({json:{data:[{id:model}]},headers:cors});
  if(!url.pathname.endsWith("/chat/completions"))return route.abort();
  const request=route.request().postDataJSON() as {messages:Message[];tools?:Tool[]};
  const names=(request.tools??[]).map(t=>t.function.name);
  const last=request.messages.at(-1);
  const chosen=names.includes("website_get_supplier_quote")?"website_get_supplier_quote":names.includes(preferred)?preferred:undefined;
  const delta=last?.role==="tool"?{content:last.content}:chosen?{tool_calls:[{index:0,id:"fixture-"+chosen,type:"function",function:{name:chosen,arguments:JSON.stringify(chosen.startsWith("website_")?{}:{request:"Read EQ-01 quote and budget decision."})}}]}:{content:"No permitted tool available."};
  const body="data: "+JSON.stringify({model:"neuro-san-mock-browser",choices:[{index:0,delta,finish_reason:"tool_calls" in delta?"tool_calls":"stop"}]})+"\n\ndata: [DONE]\n\n";
  return route.fulfill({status:200,headers:{...cors,"Content-Type":"text/event-stream","X-Nsdeploy-LLM-Route":"mock"},body});
}
async function prepare(page:Page,openRouter=false){
  const requests:string[]=[];
  const leaks:string[]=[];
  const key=openRouter?"sk-or-agent-test-canary":fixtureKey;
  const models:string[]=[];
  await page.route("**/*",async route=>{
    const request=route.request();const url=new URL(request.url());
    if(openRouter&&url.origin==="https://openrouter.ai"){
      if(url.pathname.endsWith("/chat/completions"))models.push(request.postDataJSON().model);
      return scriptedRouter(route,"v2_supplier_v2","openrouter/free");
    }
    if(url.origin===routerOrigin)return scriptedRouter(route,"v2_supplier_v2");
    if(url.origin===peerOrigin){requests.push(url.pathname);if(JSON.stringify(request.headers()).includes(key)||request.postData()?.includes(key))leaks.push(url.pathname);return route.continue();}
    if(url.origin===appOrigin)return route.continue();
    return route.abort();
  });
  await page.goto("/");
  await page.locator("#ns-input").waitFor();
  // Use the reference runtime's setup UI; the only credential is a synthetic canary.
  await page.getByRole("button",{name:"Agent workspace"}).click();
  await page.locator("#ns-key").fill(key);
  if(openRouter)await page.getByRole("button",{name:"Use automatic free router"}).click();
  await page.locator("#ns-apply").click();
  await page.waitForLoadState("domcontentloaded");
  await page.locator("#ns-input").waitFor();
  await page.getByRole("button",{name:"Agent workspace"}).click();
  return {requests,leaks,models};
}
test("no-key dashboard verifies v2, views evidence and shows repaired gate",async({page})=>{
  await page.goto("/#overview");
  await expect(page.getByText("Control plane online")).toBeVisible();
  await page.getByRole("button",{name:"Run verification",exact:true}).click();
  await expect(page.getByText("Verification persisted")).toBeVisible();
  await expect(page.getByText("FAILED ASSERTIONS")).toBeVisible();
  await expect(page.locator(".quote.observed strong")).toHaveText("₹95,000.00");
  await page.getByRole("button",{name:"Dependencies",exact:true}).click(); await page.getByRole("button",{name:/procurement supplier_quote/i}).click(); await expect(page.getByText("Contract specification")).toBeVisible(); await page.getByRole("button",{name:/Inventory availability/}).click(); await expect(page.locator("pre.code")).toContainText("inventory-availability");
  await page.getByRole("button",{name:"Verification Lab",exact:true}).click(); await expect(page.getByText("Four-cell differential test")).toBeVisible(); await page.getByRole("button",{name:"Evidence Explorer",exact:true}).click(); await expect(page.getByText("Persisted verification evidence")).toBeVisible(); const downloadPromise=page.waitForEvent("download"); await page.getByRole("button",{name:"Export JSON"}).click(); const download=await downloadPromise; expect(download.suggestedFilename()).toMatch(/^relayproof-.*\.json$/); await page.screenshot({path:"docs/screenshots/evidence-desktop.png",fullPage:false});
  await page.getByRole("button",{name:"Release Center"}).click();
  await expect(page.getByText("Procurement budget",{exact:true}).first()).toBeVisible();
  await expect(page.getByText("BLOCKED",{exact:true}).first()).toBeVisible();
  await page.getByRole("button",{name:"v3 Repaired candidate"}).click();
  await page.getByRole("button",{name:"Run verification",exact:true}).click();
  await expect(page.getByText("ELIGIBLE",{exact:true}).first()).toBeVisible(); await page.screenshot({path:"docs/screenshots/release-desktop.png",fullPage:false});
  await page.getByRole("button",{name:"Overview"}).click();
  await page.getByRole("button",{name:"v2 Faulty candidate"}).click();
  await mkdir("docs/screenshots",{recursive:true});
  await page.screenshot({path:"docs/screenshots/dashboard-desktop.png",fullPage:false});
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({path:"docs/screenshots/dashboard-mobile.png",fullPage:false});
});
test("agent automation: official runtime asks before actual peer contact and grounds approved response through OpenRouter",async({page})=>{
  const {requests,leaks,models}=await prepare(page,true);
  await page.locator("#ns-input").fill("Read supplier v2 quote for EQ-01.");
  await page.locator("#ns-send").click();
  const card=page.locator(".ns-consent").last();
  await expect(card).toBeVisible();
  expect(requests).toHaveLength(0);
  await card.getByRole("button",{name:"Allow",exact:true}).click();
  await expect.poll(()=>requests.some(p=>p.endsWith("supplier_v2.network.json"))).toBe(true);
  await expect.poll(()=>requests.some(p=>p.endsWith("bridge-actions.js"))).toBe(true);
  await expect(page.locator("#ns-msgs")).toContainText("9500000",{timeout:20000});
  expect(leaks).toHaveLength(0);
  expect(models.length).toBeGreaterThanOrEqual(4);
  expect([...new Set(models)]).toEqual(["openrouter/free"]);
});
test("agent automation: declined consent prevents peer requests",async({page})=>{
  const {requests}=await prepare(page);
  await page.locator("#ns-input").fill("Read supplier v2 quote for EQ-01.");
  await page.locator("#ns-send").click();
  const card=page.locator(".ns-consent").last();
  await expect(card).toBeVisible();
  await card.getByRole("button",{name:"Decline",exact:true}).click();
  await expect(page.locator("#ns-msgs")).toContainText(/declined|unavailable/i);
  expect(requests).toHaveLength(0);
});


test("agent automation: standalone published peer pages mount their reference assistants without keys",async({browser})=>{
  const context=await browser.newContext();
  try {
    for(const url of ["http://localhost:4174/v1/","http://localhost:4174/v2/","http://localhost:4174/v3/","http://localhost:4175/"]){
      const page=await context.newPage();
      await page.goto(url);
      await expect(page.locator("#ns-input")).toBeVisible();
      await expect(page.locator("#assistant-status")).toContainText("Configure your router key");
      await page.close();
    }
  }finally{await context.close();}
});

test("guided rehearsal persists three new jobs and exports their exact evidence",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{level:1})).toHaveText("Know what breaks before you ship.");
  await page.getByRole("button",{name:"Run full demo",exact:true}).click();
  await expect(page.getByText("3 of 3 stages persisted")).toBeVisible();
  const cards=page.locator(".stage-card");
  await expect(cards.nth(0).locator(".stage-result")).toContainText("ELIGIBLE");
  await expect(cards.nth(1).locator(".stage-result")).toContainText("BLOCKED");
  await expect(cards.nth(2).locator(".stage-result")).toContainText("ELIGIBLE");
  await expect(page.getByText("What changed between v1 and v2?")).toBeVisible();
  await expect(page.getByText("Identical",{exact:true})).toBeVisible();
  const downloaded=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export rehearsal"}).click();
  const download=await downloaded;
  expect(download.suggestedFilename()).toBe("relayproof-release-rehearsal.json");
  const stream=await download.createReadStream();
  const bytes=[]; for await(const part of stream!)bytes.push(part);
  const report=JSON.parse(Buffer.concat(bytes).toString("utf8"));
  expect(report.mode).toBe("fixture");
  expect(report.stages.map((stage:{gate:{decision:string}})=>stage.gate.decision)).toEqual(["ELIGIBLE","BLOCKED","ELIGIBLE"]);
  expect(new Set(report.stages.map((stage:{jobId:string})=>stage.jobId)).size).toBe(3);
  for(const stage of report.stages){
    expect(stage.records.map((record:{id:string})=>record.id).sort()).toEqual(stage.gate.checks.map((check:{evidenceId:string})=>check.evidenceId).sort());
  }
  await page.getByRole("button",{name:"Presentation mode"}).click();
  await expect(page.locator(".sidebar")).toBeHidden();
  await page.screenshot({path:"docs/screenshots/design-presentation.png",fullPage:false});
  await page.keyboard.press("Escape");
  await expect(page.locator(".sidebar")).toBeVisible();
  await page.getByRole("button",{name:"Switch to light theme"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await page.waitForTimeout(250);
  await page.screenshot({path:"docs/screenshots/design-rehearsal-light.png",fullPage:false});
  await page.getByRole("button",{name:"Switch to dark theme"}).click();
  await page.getByRole("button",{name:"Inspect v2"}).click();
  await expect(page.getByText("Four-cell differential test")).toBeVisible();
  await expect(page.locator(".differential-cell").filter({hasText:"REJECT"})).toHaveCount(2);
  await expect(page.locator(".differential-cell").filter({hasText:"APPROVE"})).toHaveCount(2);
  await page.getByLabel("Scenario",{exact:true}).selectOption("budget-equal");
  await expect(page.locator(".differential-cell")).toHaveCount(4);
  await page.getByLabel("Scenario",{exact:true}).selectOption("budget-over");
  await page.screenshot({path:"docs/screenshots/design-verification.png",fullPage:false});
  await page.getByRole("button",{name:"Release rehearsal",exact:true}).click();
  await page.getByRole("button",{name:"Reset rehearsal"}).click();
  await expect(page.getByText("0 of 3 stages persisted")).toBeVisible();
  await page.getByRole("button",{name:"Run v1",exact:true}).click();
  await expect(page.getByText("1 of 3 stages persisted")).toBeVisible();
});

test("landing page supports small screens, reduced motion and direct workspace navigation",async({page})=>{
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await expect(page.getByRole("button",{name:"Run full demo"})).toBeEnabled();
  await page.screenshot({path:"docs/screenshots/landing-desktop.png"});
  await page.getByRole("button",{name:"Preview v3 Repaired candidate"}).click();
  await expect(page.locator(".viewer-reading strong")).toHaveText("Repaired candidate");
  await page.setViewportSize({width:390,height:844});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({path:"docs/screenshots/landing-mobile.png"});
  await page.getByRole("button",{name:"Open workspace"}).click();
  await expect(page.getByRole("heading",{level:1})).toHaveText("Release confidence");
  await page.getByRole("button",{name:"RelayProof home"}).click();
  await page.getByRole("button",{name:"Switch to light theme"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await page.getByRole("button",{name:"View completed run"}).click();
  await expect(page.locator(".stage-result").nth(1)).toContainText("BLOCKED");
  await page.getByRole("button",{name:"Inspect v3"}).click();
  await page.getByLabel("Consumer contract",{exact:true}).selectOption("inventory-availability");
  await expect(page.locator(".four-cell .panel-head")).toContainText("PASS");
  await page.route("**/api/**",route=>route.abort());
  await page.reload();
  await expect(page.getByRole("heading",{name:"Recorded fixture decisions"})).toBeVisible();
  expect(errors).toEqual([]);
});
