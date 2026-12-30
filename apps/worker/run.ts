import {chromium} from "@playwright/test";
import {mkdir,writeFile} from "node:fs/promises";
import {runProbe,type ProbeResult} from "../../packages/browser-adapter/probe";
import {demoScenarios} from "../../packages/core/scenarios";
import type {Candidate} from "../../packages/core";
const mode=process.argv.includes("--live")?"live-browser":"scripted-browser";
const candidate=process.argv.includes("--repair")?"v3":"v2"; const profile=mode==="live-browser"||process.argv.includes("--full")?"full":"canonical";
const key=process.env.RELAYPROOF_OPENROUTER_KEY;
if(mode==="live-browser"&&(!key?.startsWith("sk-or-")||process.env.RELAYPROOF_LIVE_APPROVED!=="1"))throw Error("Live execution requires an approved, scoped OpenRouter key. See docs/deploy.md.");
const runnerToken=process.env.RELAYPROOF_RUNNER_TOKEN; const api=process.env.RELAYPROOF_API_URL??"http://127.0.0.1:4176"; async function runnerRequest(path:string,body:object){const response=await fetch(api+path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+runnerToken},body:JSON.stringify(body)}); if(!response.ok)throw Error("Runner API rejected request: "+response.status); return response.json();} const job=runnerToken?await runnerRequest("/api/v1/runner/jobs",{candidate,mode,profile}):null;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:["--no-sandbox"]});
const results:ProbeResult[]=[];
try{
  const selected=demoScenarios.filter(s=>s.capability!=="compliance_status"&&(profile==="full"||["budget-over","stock-ready"].includes(s.id))); for(const version of ["v1",candidate] as Candidate[])for(const wording of ["base","equivalent"] as const)for(const scenario of selected)results.push(await runProbe(browser,version,wording,scenario.capability,mode,key,scenario.id));
  results.push(await runProbe(browser,"v1","base","compliance_status",mode,key));
}finally{await browser.close();}
await mkdir("benchmarks/results",{recursive:true});
await writeFile("benchmarks/results/"+mode+(profile==="full"?"-full":"")+"-"+candidate+".json",JSON.stringify({mode,profile,candidate,checkedAt:new Date().toISOString(),results},null,2));
if(job)console.log(JSON.stringify(await runnerRequest("/api/v1/runner/jobs/"+job.id+"/complete",{results}),null,2));
console.log(JSON.stringify({mode,attempted:results.length,grounded:results.filter(r=>r.outcome==="OBSERVED").length,modelRequests:results.reduce((n,r)=>n+r.modelRequests,0),releaseEvidence:mode==="live-browser"&&job?"scoped live evaluation":"diagnostic only"},null,2));
process.exitCode=results.every(r=>r.outcome==="OBSERVED")?0:1;



