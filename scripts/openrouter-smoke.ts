import {chromium} from "@playwright/test";

const key=process.env.OPENROUTER_API_KEY;
if(!key?.startsWith("sk-or-")){
  console.error("Set OPENROUTER_API_KEY locally before running this check.");
  process.exit(2);
}
const app="http://127.0.0.1:4173";
const router="https://openrouter.ai";
const model=process.env.RELAYPROOF_FREE_MODEL??"openrouter/free";
if(model!=="openrouter/free"&&!/^[\w.-]+\/[\w.-]+:free$/.test(model)){
  console.error("Choose openrouter/free or an explicit :free model.");
  process.exit(2);
}
const credential=key;
let calls=0;
let toolReceipt=false;
let providerStatus:number|undefined;
let blocked=false;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox"]});
try{
  const context=await browser.newContext({serviceWorkers:"block"});
  const page=await context.newPage();
  page.setDefaultTimeout(20000);
  await page.route("**/*",async route=>{
    const request=route.request();
    const url=new URL(request.url());
    if(url.origin===app){
      // The upstream runtime mirrors profiles to a localhost cookie. Do not
      // forward that cookie (or any authorization header) to the local site.
      const headers={...request.headers()};
      delete headers.cookie;
      delete headers.authorization;
      if(url.search.includes(credential)||request.postData()?.includes(credential)){
        blocked=true;
        return route.abort();
      }
      return route.continue({headers});
    }
    if(url.origin!==router||!["/api/v1/models","/api/v1/chat/completions"].includes(url.pathname)||!["GET","POST","OPTIONS"].includes(request.method())){
      return route.abort();
    }
    if(request.method()==="POST"){
      const body=request.postDataJSON() as {model?:string;messages?:{role:string;name?:string;content?:string}[]};
      if(++calls>4||body.model!==model){blocked=true;return route.abort();}
      toolReceipt ||= !!body.messages?.some(message=>message.role==="tool"&&message.name==="website_list_contracts"&&message.content?.includes("procurement-budget"));
    }
    // Do not automatically retry a real inference or follow a redirect.
    try{
      const response=await route.fetch({maxRedirects:0,maxRetries:0,timeout:45000});
      if(response.status()>=400)providerStatus=response.status();
      if(response.status()>=300&&response.status()<400){blocked=true;return route.abort();}
      return route.fulfill({response});
    }catch{return route.abort();}
  });
  await page.goto(app+"/#assistant");
  await page.locator("#ns-input").waitFor();
  await page.getByRole("button",{name:"Model settings",exact:true}).click();
  await page.locator("#ns-key").fill(credential);
  await page.getByRole("button",{name:"Use automatic free router"}).click();
  await page.locator("#ns-model").fill(model);
  await Promise.all([page.waitForEvent("load"),page.locator("#ns-apply").click()]);
  await page.locator("#ns-input").fill("List the active behavioral contracts. Call the website tool and report the contract IDs.");
  await page.locator("#ns-send").click();
  await page.locator("#ns-msgs .ns-msg.user").last().waitFor({timeout:20000});
  await page.waitForFunction(()=>document.querySelector(".ns-inputbar")?.getAttribute("data-turn-active")==="false",null,{timeout:90000});
  const reply=await page.locator("#ns-msgs .ns-msg.bot").last().textContent();
  const grounded=toolReceipt&&!!reply?.includes("procurement-budget");
  console.log(JSON.stringify({mode:"live diagnostic",model,requests:calls,providerStatus:providerStatus??null,grounded,blocked}));
  process.exitCode=grounded&&calls>0&&!providerStatus&&!blocked?0:1;
}catch{
  // Avoid printing browser exceptions, request bodies or any credential.
  console.error(JSON.stringify({mode:"live diagnostic",result:"INCONCLUSIVE",requests:calls,providerStatus:providerStatus??null,blocked}));
  process.exitCode=1;
}finally{await browser.close();}
