import {spawnSync} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";

const local=process.argv.includes("--local");
const scripted=process.argv.includes("--scripted-only");
const nvidia=process.argv.includes("--nvidia");
const profile=JSON.parse(readFileSync(resolve(nvidia?"packages/browser-adapter/nvidia-profile.json":"packages/browser-adapter/openrouter-profile.json"),"utf8"));
const origins=["RELAYPROOF_WEB_ORIGIN","RELAYPROOF_SUPPLIER_ORIGIN","RELAYPROOF_LOGISTICS_ORIGIN"].map(name=>{
  const value=process.env[name];
  if(!value)throw Error(name+" is required");
  const url=new URL(value);
  if(url.origin!==value||url.protocol!==(local?"http:":"https:")||local&&!["127.0.0.1","localhost"].includes(url.hostname))throw Error("Invalid origin: "+name);
  return value;
});
if(new Set(origins).size!==3)throw Error("Three distinct site origins required");
const env={...process.env};
delete env.NVIDIA_API_KEY;
if(!scripted){
  if(env.RELAYPROOF_LIVE_APPROVED!=="1"||!nvidia&&!env.CONFORMANCE_OPENROUTER_API_KEY)throw Error("Configure the model credential and approve the bounded real-model check locally.");
  if(nvidia){
    const response=await fetch(origins[0]+profile.relayPath+"/status",{redirect:"error",signal:AbortSignal.timeout(90000)});
    const status=await response.json();
    if(!response.ok||status.enabled!==true||status.model!==profile.model||status.remaining<5)throw Error("The NVIDIA gateway is disabled or has insufficient remaining allowance.");
  }
}
for(const name of Object.keys(env))if(name.startsWith("CONFORMANCE_")&&name.endsWith("_API_KEY")&&(scripted||nvidia||name!=="CONFORMANCE_OPENROUTER_API_KEY"))delete env[name];
const targets=[["main",origins[0]+"/"],...["v1","v2","v3"].map(version=>["supplier-"+version,origins[1]+"/"+version+"/"]),["compliance",origins[2]+"/"]];
const out=resolve("docs/results",(local?"release-local":"release-public")+(nvidia?"-nvidia":""));
mkdirSync(out,{recursive:true});
let failed=false;
for(const [name,url] of targets){
  const args=["upstream/agentic-web/conformance/check_site.mjs",url,"--json"];
  if(local)args.push("--local-site");
  if(scripted)args.push("--scripted-only");
  if(process.env.CHROME_PATH)args.push("--chrome",process.env.CHROME_PATH);
  console.log("Checking "+name);
  if(!scripted){
    try{
      const read=async address=>{
        const response=await fetch(address,{redirect:"error",signal:AbortSignal.timeout(90000)});
        if(!response.ok)throw Error("Artifact unavailable");
        return response.json();
      };
      const manifest=await read(new URL("agent-manifest.json",url));
      const expectedRouter=nvidia?origins[0]+profile.relayPath:profile.router;
      if(manifest.llm_router?.base_url!==expectedRouter||manifest.llm_router?.mock!==false||nvidia&&manifest.llm_router?.publisher_funded!==true)throw Error("Unexpected router");
      for(const network of manifest.networks){
        const address=new URL(network.hocon,url);
        if(address.origin!==new URL(url).origin)throw Error("Network outside published origin");
        const definition=await read(address);
        if(definition.llm_config?.model_name!==profile.model||(definition.tools??[]).some(tool=>tool.llm_config?.model_name&&tool.llm_config.model_name!==profile.model))throw Error("The deployed model does not match the pinned profile");
      }
    }catch{
      console.log(name+": free-model preflight failed; no real request sent");
      failed=true;
      continue;
    }
  }
  const result=spawnSync(process.execPath,args,{env,encoding:"utf8",timeout:180000,maxBuffer:4*1024*1024});
  try{
    const raw=JSON.parse(result.stdout);
    writeFileSync(resolve(out,name+".json"),JSON.stringify(raw,null,2)+"\n");
    const model=raw.checks?.find(check=>check.id==="page.model");
    console.log(name+": "+raw.result+" · "+(model?.status??"model result unavailable"));
    failed ||= result.status!==0||raw.result!=="PASS"||!scripted&&String(model?.status).toUpperCase()!=="PASS";
  }catch{
    console.log(name+": checker did not return a complete report");
    failed=true;
  }
}
process.exitCode=failed?1:0;
