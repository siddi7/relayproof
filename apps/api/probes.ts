import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {bytesDigest,digest,oracle,evaluate,type Candidate,type Verdict,type Context,type Cell,type Observation,type Decision} from "../../packages/core";
import {scenarios,demoScenarios} from "../../packages/core/scenarios";
import type {Contract} from "../../packages/contracts";
import type {ProbeResult,Facts} from "../../packages/browser-adapter/probe";
import type {Registry} from "./registry";
import {pool} from "./db";
import openRouterProfile from "../../packages/browser-adapter/openrouter-profile.json" with {type:"json"};

const candidateSchema={enum:["v1","v2","v3"]};
const modeSchema={enum:["scripted-browser","live-browser"]};
const profileSchema={enum:["canonical","full"]};
const scenarioIds=demoScenarios.map(s=>s.id);
const factsSchema={type:"object",additionalProperties:false,properties:{
  scenarioId:{enum:scenarioIds},currency:{enum:["INR","USD"]},decision:{enum:["APPROVE","REJECT","AVAILABLE","UNAVAILABLE","COMPLIANT","EXPIRED"]},
  version:candidateSchema,certified:{type:"boolean"},
  ...Object.fromEntries(["totalMinor","equipmentMinor","mandatoryFeeMinor","budgetMinor","stock","requested"].map(k=>[k,{type:"integer",minimum:0,maximum:Number.MAX_SAFE_INTEGER}]))
}};
export const createProbeSchema={type:"object",additionalProperties:false,required:["candidate","mode"],properties:{candidate:candidateSchema,mode:modeSchema,profile:profileSchema}};
export const completeProbeSchema={type:"object",additionalProperties:false,required:["results"],properties:{results:{type:"array",minItems:9,maxItems:29,items:{
  type:"object",additionalProperties:false,required:["mode","version","wording","capability","scenarioId","prompt","consent","peerRequests","groundedReceipts","modelRequests","verifiedModelResponses","requestedModel","artifacts","finalFacts","durationMs","outcome"],
  properties:{mode:modeSchema,version:candidateSchema,wording:{enum:["base","equivalent"]},capability:{enum:["supplier_quote","supplier_inventory","compliance_status"]},scenarioId:{enum:scenarioIds},prompt:{type:"string",maxLength:300},
    consent:{type:"boolean"},peerRequests:{type:"array",maxItems:80,items:{type:"string",maxLength:200,pattern:"^http://localhost:417[45]/[a-zA-Z0-9_./-]+$"}},
    groundedReceipts:{type:"array",maxItems:4,items:{type:"object",additionalProperties:false,required:["tool","facts"],properties:{tool:{enum:["website_get_supplier_quote","website_get_supplier_inventory","website_get_compliance_status"]},facts:factsSchema}}},
    modelRequests:{type:"integer",minimum:0,maximum:9},verifiedModelResponses:{type:"integer",minimum:0,maximum:8},requestedModel:{enum:["alibaba/qwen3.8-flash",openRouterProfile.model,"unknown",""]},
    artifacts:{type:"object",maxProperties:4,propertyNames:{pattern:"^http://localhost:417[45]/[a-zA-Z0-9_./-]+$"},additionalProperties:{type:"string",pattern:"^[0-9a-f]{64}$"}},
    finalFacts:{anyOf:[factsSchema,{type:"null"}]},durationMs:{type:"integer",minimum:0,maximum:120000},outcome:{enum:["OBSERVED","INCONCLUSIVE"]},errorCode:{const:"PROBE_INCOMPLETE"}
  }
}}}};
type ProbeMode=ProbeResult["mode"];
type Profile="canonical"|"full";
interface JobContext {candidate:Candidate;mode:ProbeMode;profile:Profile;versions:Record<string,{id:string;origin:string;network_id:string;manifest_digest:string;network_digest:string;artifact_digest:string;artifact_path:string;siteActionsDigest:string;bridgeActionsDigest:string}>;graphDigest:string;runtimeDigest:string;contexts:Context[];contracts:Contract[]}
async function scope(registry:Registry,candidate:Candidate,mode:ProbeMode,profile:Profile):Promise<JobContext>{
  const keys=[...new Set(["v1",candidate,"logistics"])]; for(const key of keys)await registry.registerKnown(key); const contexts=registry.contexts(candidate,"live"); const versions=Object.fromEntries(await Promise.all(keys.map(async k=>{const v=registry.versions[k]!; return [k,{...v,siteActionsDigest:bytesDigest(await readFile(join(v.artifact_path,"site-actions.js"))),bridgeActionsDigest:bytesDigest(await readFile(join(v.artifact_path,"bridge/bridge-actions.js")))}] as const;})));
  return {candidate,mode,profile,versions,graphDigest:registry.graphDigest,runtimeDigest:registry.runtimeDigest,contexts,contracts:registry.revisions.filter(r=>contexts.some(c=>c.contractDigest===r.digest)).map(r=>r.document)};
}
export async function createProbe(registry:Registry,candidate:Candidate,mode:ProbeMode,profile:Profile){
  if(mode==="live-browser"&&(process.env.RELAYPROOF_LIVE_APPROVED!=="1"||profile!=="full"))throw Error("Full live scope requires explicit operator approval");
  const context=await scope(registry,candidate,mode,profile);
  const job=(await pool.query<{id:string}>("INSERT INTO browser_probe_jobs(candidate,mode,context,context_digest,status) VALUES($1,$2,$3,$4,'RUNNING') RETURNING id",[registry.versions[candidate]!.id,mode,JSON.stringify(context),digest(context)])).rows[0]!;
  return {id:job.id,context};
}
function output(facts:Facts|null|undefined):Observation{
  return {decision:facts?.decision as Decision|undefined,totalMinor:facts?.totalMinor,currency:facts?.currency};
}
export async function completeProbe(id:string,results:ProbeResult[]){
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const row=(await client.query<{context:JobContext;status:string}>("SELECT context,status FROM browser_probe_jobs WHERE id=$1 AND created_at>now()-interval '30 minutes' FOR UPDATE",[id])).rows[0];
    if(!row||row.status!=="RUNNING")throw Error("Unknown, expired or completed runner job");
    const context=row.context;
    const selected=demoScenarios.filter(s=>s.capability!=="compliance_status"&&(context.profile==="full"||["budget-over","stock-ready"].includes(s.id)));
    const expectedCells=new Set(["v1","candidate"].flatMap(role=>["base","equivalent"].flatMap(wording=>selected.map(s=>role+"/"+wording+"/"+s.id))));
    expectedCells.add("v1/base/certificate-valid");
    if(context.candidate==="v1")throw Error("Browser probe expects candidate v2 or v3");
    const cells:Cell[]=[];
    const observations=results.map(result=>{
      const role=result.version==="v1"?"v1":result.version===context.candidate?"candidate":"unknown";
      const cell=role+"/"+result.wording+"/"+result.scenarioId;
      if(result.mode!==context.mode||!expectedCells.delete(cell))throw Error("Unexpected probe cell");
      const scenario=scenarios.find(s=>s.id===result.scenarioId);
      if(!scenario||scenario.capability!==result.capability)throw Error("Wrong scenario capability");
      const version=context.versions[result.capability==="compliance_status"?"logistics":result.version]!;
      const dir=result.capability==="compliance_status"?version.origin:version.origin+"/"+result.version;
      const exact=result.artifacts[dir+"/agent-manifest.json"]===version.manifest_digest&&result.artifacts[dir+"/"+version.network_id+".network.json"]===version.network_digest&&result.artifacts[dir+"/site-actions.js"]===version.siteActionsDigest&&result.artifacts[dir+"/bridge/bridge-actions.js"]===version.bridgeActionsDigest;
      const expected=oracle(scenario);
      const receipt=result.groundedReceipts.find(r=>r.tool==="website_get_"+result.capability)?.facts;
      const data=Object.fromEntries(Object.keys(scenario.input).map(key=>[key,receipt?.[key as keyof Facts]])) as typeof scenario.input;
      const correctScope=result.peerRequests.every(path=>path.startsWith(dir+"/"));
      const modelVerified=context.mode==="scripted-browser"||result.modelRequests>0&&result.verifiedModelResponses===result.modelRequests&&result.requestedModel===openRouterProfile.model;
      const observed=exact&&correctScope&&result.consent&&result.outcome==="OBSERVED"&&!!receipt&&modelVerified&&(result.capability==="compliance_status"||receipt.scenarioId===scenario.id&&receipt.version===result.version);
      let verdict:Verdict="INCONCLUSIVE";
      if(observed&&receipt){
        const mismatch=receipt.decision!==undefined&&receipt.decision!==expected.decision||expected.totalMinor!==undefined&&receipt.totalMinor!==undefined&&receipt.totalMinor!==expected.totalMinor||expected.currency!==undefined&&receipt.currency!==undefined&&receipt.currency!==expected.currency;
        const finalMismatch=result.finalFacts?.decision!==undefined&&result.finalFacts.decision!==expected.decision||expected.totalMinor!==undefined&&result.finalFacts?.totalMinor!==undefined&&result.finalFacts?.totalMinor!==expected.totalMinor;
        if(mismatch||finalMismatch)verdict="FAIL";
        else if(receipt.decision===expected.decision&&digest(data)===digest(scenario.input)&&(expected.totalMinor===undefined||receipt.totalMinor===expected.totalMinor&&receipt.currency===expected.currency)&&result.finalFacts?.decision===expected.decision&&(expected.totalMinor===undefined||result.finalFacts?.totalMinor===expected.totalMinor&&result.finalFacts?.currency===expected.currency))verdict="PASS";
      }
      if(result.capability!=="compliance_status"){
        cells.push({version:result.version,wording:result.wording,role:role==="v1"?"baseline":"candidate",scenarioId:scenario.id,prompt:"Controlled browser scenario "+scenario.id+" ("+result.wording+")",input:scenario.input,output:observed?output(result.finalFacts):{},complete:observed&&correctScope,trace:observed&&receipt?[{id:cell,sequence:1,type:"tool.result",capability:result.capability,origin:version.origin,data,reported:output(receipt),provenance:"browser"}]:[]});
      }
      return {cell,version:result.version,wording:result.wording,scenarioId:scenario.id,capability:result.capability,consent:result.consent,mode:result.mode,artifacts:result.artifacts,exact,peerRequests:result.peerRequests,groundedReceipts:result.groundedReceipts,finalFacts:result.finalFacts,modelRequests:result.modelRequests,verifiedModelResponses:result.verifiedModelResponses,requestedModel:result.requestedModel,durationMs:result.durationMs,expected,verdict};
    });
    if(expectedCells.size)throw Error("Required diagnostic cells missing");
    const live=context.mode==="live-browser"&&context.profile==="full";
    const reports=context.profile==="full"?context.contracts.map(contract=>evaluate(contract,demoScenarios,context.candidate,false,cells,context.mode==="live-browser"?"live":"scripted-browser")):[];
    const releaseEligible=live&&reports.length>0&&reports.every(r=>r.verdict==="PASS");
    const report={context,observations,reports,provenance:live?"authenticated-live-browser":"authenticated-browser-diagnostic",releaseEligible,reason:live?"Full scoped live policy evaluated from grounded observations":"Scripted inference or canonical-only scope"};
    const record=(await client.query<{id:string}>("INSERT INTO browser_probe_records(job_id,observations,digest) VALUES($1,$2,$3) RETURNING id",[id,JSON.stringify(report),digest(report)])).rows[0]!;
    if(live){
      const candidateId=context.versions[context.candidate]!.id;
      const job=(await client.query<{id:string}>("INSERT INTO verification_jobs(candidate,mode,status,graph_digest,ended_at) VALUES($1,'live','SUCCEEDED',$2,now()) RETURNING id",[candidateId,context.graphDigest])).rows[0]!;
      for(const evaluated of reports){
        const ctx=context.contexts.find(c=>c.contractId===evaluated.contractId)!;
        const contract=context.contracts.find(c=>c.id===evaluated.contractId)!;
        const revision=(await client.query<{id:string}>("SELECT id FROM contract_revisions WHERE contract_id=$1 AND revision=$2 AND digest=$3",[contract.id,contract.revision,ctx.contractDigest])).rows[0]!;
        await client.query("INSERT INTO verification_records(job_id,contract_revision,context,context_digest,verdict,report,report_digest,provenance,checked_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,'trusted-browser',now(),now()+make_interval(secs=>$8))",[job.id,revision.id,JSON.stringify(ctx),digest(ctx),evaluated.verdict,JSON.stringify(evaluated),digest(evaluated),contract.releasePolicy.maxAgeSeconds]);
      }
    }
    await client.query("UPDATE browser_probe_jobs SET status='SUCCEEDED',completed_at=now() WHERE id=$1",[id]);
    await client.query("COMMIT");
    return {id:record.id,results:observations.map(o=>({cell:o.cell,verdict:o.verdict,exact:o.exact})),releaseEligible,reports:reports.map(r=>({contractId:r.contractId,verdict:r.verdict}))};
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}
export async function recentProbes(){
  return (await pool.query("SELECT id,job_id,digest,created_at,observations FROM browser_probe_records ORDER BY created_at DESC LIMIT 10")).rows;
}


