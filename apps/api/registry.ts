import {readFile,readdir} from "node:fs/promises";
import {join} from "node:path";
import {contracts,validateContract,type Contract} from "../../packages/contracts";
import {bytesDigest,digest,graph,impact,evaluate,gate,type Candidate,type Context,type Verification} from "../../packages/core";
import {demoScenarios} from "../../packages/core/scenarios";
import {pool} from "./db";
import openRouterProfile from "../../packages/browser-adapter/openrouter-profile.json" with {type:"json"};

export const candidates:Candidate[]=["v1","v2","v3"];
type Version={id:string;networkUuid:string;label:string;origin:string;network_id:string;manifest_digest:string;network_digest:string;artifact_digest:string;artifact_path:string};
type Revision={id:string;consumer_version:string;digest:string;document:Contract};
const root="apps/web/public";
const supplierOrigin=process.env.RELAYPROOF_SUPPLIER_ORIGIN??"http://localhost:4174";
const logisticsOrigin=process.env.RELAYPROOF_LOGISTICS_ORIGIN??"http://localhost:4175";
const mainOrigin=process.env.RELAYPROOF_WEB_ORIGIN??"http://127.0.0.1:4173";
async function filesDigest(dir:string):Promise<string>{
  const entries=await readdir(dir,{withFileTypes:true});
  const hashes:Record<string,string>={};
  for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
    const path=join(dir,entry.name);
    hashes[entry.name]=entry.isDirectory()?await filesDigest(path):bytesDigest(await readFile(path));
  }
  return digest(hashes);
}
async function register(origin:string,networkId:string,display:string,role:"provider"|"consumer",label:string,dir:string,artifactPath:string):Promise<Version>{
  await pool.query("INSERT INTO networks(origin,network_id,display_name,role) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[origin,networkId,display,role]);
  const network=(await pool.query<{id:string}>("SELECT id FROM networks WHERE origin=$1 AND network_id=$2",[origin,networkId])).rows[0]!;
  const manifest=bytesDigest(await readFile(join(dir,"agent-manifest.json")));
  const networkDigest=bytesDigest(await readFile(join(dir,artifactPath)));
  const artifactDigest=await filesDigest(dir);
  await pool.query("INSERT INTO network_versions(network_id,label,manifest_digest,network_digest,artifact_digest,artifact_path) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",[network.id,label,manifest,networkDigest,artifactDigest,dir]);
  return (await pool.query<Version>("SELECT v.*, n.id AS \"networkUuid\",n.origin,n.network_id AS network_id FROM network_versions v JOIN networks n ON n.id=v.network_id WHERE v.network_id=$1 AND v.label=$2 AND v.artifact_digest=$3",[network.id,label,artifactDigest])).rows[0]!;
}
export class Registry {
  versions:Record<string,Version>={};
  revisions:Revision[]=[];
  graphDigest=digest(graph);
  runtimeDigest="";
  fixtureDigest=""; runnerDigest="";
  async seed(){
    const runtimeDigest=await filesDigest(join(root,"runtime"));
    this.runtimeDigest=runtimeDigest; this.runnerDigest=digest([bytesDigest(await readFile("packages/browser-adapter/probe.ts")),bytesDigest(await readFile("apps/api/probes.ts"))]);
    this.fixtureDigest=digest({scenarios:demoScenarios,engine:bytesDigest(await readFile("packages/core/index.ts")),contracts:bytesDigest(await readFile("packages/contracts/index.ts"))});
    for(const candidate of candidates) {
      this.versions[candidate]=await register(supplierOrigin,"supplier_"+candidate,"Northstar Supply "+candidate,"provider",candidate,"apps/supplier-peer/public/"+candidate,"supplier_"+candidate+".network.json");
    }
    await this.registerKnown("logistics");
    for(const c of contracts){
      const cv=await register(mainOrigin,c.consumer,"RelayProof "+c.consumer,"consumer","v1",root,"relayproof.network.json");
      this.versions[c.consumer]=cv;
      await pool.query("INSERT INTO contract_revisions(contract_id,revision,consumer_version,digest,document) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",[c.id,c.revision,cv.id,digest(c),JSON.stringify(c)]);
      const row=(await pool.query<Revision>("SELECT id,consumer_version,digest,document FROM contract_revisions WHERE contract_id=$1 AND revision=$2",[c.id,c.revision])).rows[0]!;
      if(row.digest!==digest(c))throw new Error("Contract revision conflict; publish a new revision for changed consumer/artifact.");
    }
    this.revisions=(await pool.query<Revision>("SELECT DISTINCT ON (contract_id) id,consumer_version,digest,document FROM contract_revisions ORDER BY contract_id,revision DESC")).rows;
    await pool.query("INSERT INTO graph_snapshots(digest,edges) VALUES($1,$2) ON CONFLICT DO NOTHING",[this.graphDigest,JSON.stringify(graph)]);
  }
  async registerKnown(key:string){ if(candidates.includes(key as Candidate)){const v=key as Candidate;this.versions[v]=await register(supplierOrigin,"supplier_"+v,"Northstar Supply "+v,"provider",v,"apps/supplier-peer/public/"+v,"supplier_"+v+".network.json");return this.versions[v];} if(key==="logistics"){this.versions.logistics=await register(logisticsOrigin,"logistics","Meridian Compliance","provider","v1","apps/logistics-peer/public","logistics.network.json");return this.versions.logistics;} throw Error("Unknown authorized provider bundle"); }
  async publishContract(value:unknown){ const document=validateContract(value); const edge=graph.find(e=>e.consumer===document.consumer&&e.capability===document.providerCapability); const consumer=this.versions[document.consumer]; if(!edge||!consumer)throw new Error("Contract capability is outside the registered consumer scope"); const previous=this.revisions.find(r=>r.document.id===document.id); if(previous&&previous.document.consumer!==document.consumer)throw new Error("Contract ID belongs to another consumer"); if(document.revision!==(previous?.document.revision??0)+1)throw new Error("Publish the next immutable revision"); const result=await pool.query<Revision>("INSERT INTO contract_revisions(contract_id,revision,consumer_version,digest,document) VALUES($1,$2,$3,$4,$5) RETURNING id,consumer_version,digest,document",[document.id,document.revision,consumer.id,digest(document),JSON.stringify(document)]); const row=result.rows[0]!; this.revisions=[...this.revisions.filter(r=>r.document.id!==document.id),row].sort((a,b)=>a.document.id.localeCompare(b.document.id)); return row; }
  affected(){return impact("supplier",graph,this.revisions.map(r=>r.document));}
  contexts(candidate:Candidate,mode:"fixture"|"live"="fixture"):Context[]{
    const selected=this.affected().affected;
    return this.revisions.filter(r=>selected.includes(r.document.id)).map(r=>({
      candidate, contractId:r.document.id,contractDigest:r.digest,consumerVersion:this.versions[r.document.consumer]!.id,
      dependencyVector:{supplier:this.versions[candidate]!.id+":"+this.versions[candidate]!.artifact_digest, baseline:this.versions.v1!.id+":"+this.versions.v1!.artifact_digest},
      graphDigest:this.graphDigest,runtimeDigest:this.runtimeDigest,fixtureDigest:this.fixtureDigest,modelConfigDigest:digest(mode==="fixture"?{router:"deterministic",model:"fixture"}:{router:openRouterProfile.router,model:openRouterProfile.model,policy:"full-live",runnerDigest:this.runnerDigest}),mode
    }));
  }
  async records(contexts?:Context[]):Promise<Verification[]>{
    const columns='id,context,context_digest AS "contextDigest",verdict,provenance,checked_at::text AS "checkedAt",expires_at::text AS "expiresAt",report'; return contexts ? (await pool.query<Verification>("SELECT DISTINCT ON(context_digest) "+columns+" FROM verification_records WHERE context_digest=ANY($1) ORDER BY context_digest,checked_at DESC,id DESC",[contexts.map(digest)])).rows : (await pool.query<Verification>("SELECT "+columns+" FROM verification_records ORDER BY checked_at DESC,id DESC LIMIT 200")).rows;
  }
  async record(id:string):Promise<Verification|undefined>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return undefined;return (await pool.query<Verification>('SELECT id,context,context_digest AS "contextDigest",verdict,provenance,checked_at::text AS "checkedAt",expires_at::text AS "expiresAt",report FROM verification_records WHERE id=$1',[id])).rows[0];}
  async check(candidate:Candidate,mode:"fixture"|"live"="live",persist=false){
    const contexts=this.contexts(candidate,mode); const result=gate(contexts,await this.records(contexts));
    if(persist) await pool.query("INSERT INTO release_checks(candidate,policy,result) VALUES($1,$2,$3)",[this.versions[candidate]!.id,mode,JSON.stringify(result)]);
    return result;
  }
  async verify(candidate:Candidate){
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(273882)");
      const candidateId=this.versions[candidate]!.id;
      const contexts=this.contexts(candidate);
      const revisions=[...this.revisions];
      const job=(await client.query<{id:string}>("INSERT INTO verification_jobs(candidate,mode,status,graph_digest) VALUES($1,'fixture','RUNNING',$2) RETURNING id",[candidateId,this.graphDigest])).rows[0]!;
      const records:Verification[]=[];
      for(const context of contexts){
        const revision=revisions.find(r=>r.digest===context.contractDigest)!;
        const report=evaluate(revision.document,demoScenarios,candidate);
        const inserted=await client.query<Verification>('INSERT INTO verification_records(job_id,contract_revision,context,context_digest,verdict,report,report_digest,provenance,checked_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,\'controlled-fixture\',now(),now()+make_interval(secs=>$8)) RETURNING id,context,context_digest AS "contextDigest",verdict,provenance,checked_at::text AS "checkedAt",expires_at::text AS "expiresAt",report',[job.id,revision.id,JSON.stringify(context),digest(context),report.verdict,JSON.stringify(report),digest(report),revision.document.releasePolicy.maxAgeSeconds]);
        records.push(inserted.rows[0]!);
      }
      // The rehearsal must return evidence from this job, even if another caller
      // submits the same candidate immediately after the transaction completes.
      const decision=gate(contexts,records);
      await client.query("INSERT INTO release_checks(candidate,policy,result) VALUES($1,'fixture',$2)",[candidateId,JSON.stringify(decision)]);
      await client.query("UPDATE verification_jobs SET status='SUCCEEDED',ended_at=now() WHERE id=$1",[job.id]);
      await client.query("COMMIT");
      return {jobId:job.id,candidate,gate:decision};
    }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
  }
  async summary(){
    const records=await this.records();
    const gates=Object.fromEntries(await Promise.all(candidates.map(async c=>[c,await this.check(c,"fixture")])));
    const liveGates=Object.fromEntries(await Promise.all(candidates.map(async c=>[c,await this.check(c,"live")]))); return {liveGates,contracts:this.revisions.map(r=>({...r.document,digest:r.digest,consumerVersion:this.versions[r.document.consumer]!.id})),versions:this.versions,graph,impact:this.affected(),records,gates,mode:"fixture" as const};
  }
  async fixturePreviews(){
    const previews=await Promise.all(candidates.map(async candidate=>{
      const contexts=this.contexts(candidate);
      const records=await this.records(contexts);
      const decision=gate(contexts,records);
      const evidenceId=decision.checks.find(check=>check.contractId==="procurement-budget")?.evidenceId;
      const report=records.find(record=>record.id===evidenceId)?.report;
      const cell=report?.cells.find(row=>row.scenarioId==="budget-over"&&row.role==="candidate"&&row.wording==="base");
      return [candidate,{decision:decision.decision,totalMinor:cell?.output.totalMinor??null}];
    }));
    return Object.fromEntries(previews);
  }
  async agentEvidence(){
    const policies=candidates.flatMap(candidate=>(["fixture","live"] as const).map(mode=>({
      candidate,mode,contexts:this.contexts(candidate,mode)
    })));
    const records=await this.records(policies.flatMap(policy=>policy.contexts));
    const now=Date.now();
    return {asOf:new Date(now).toISOString(),synthetic:true,releases:policies.map(({candidate,mode,contexts})=>{
      const {decision,checks}=gate(contexts,records,now);
      return {candidate,mode,decision,checks:checks.map(check=>{
        const record=records.find(row=>row.id===check.evidenceId);
        if(!record)return check;
        const failure=record.report.assertions.find(row=>row.verdict==="FAIL");
        return {...check,checkedAt:record.checkedAt,expiresAt:record.expiresAt,
          firstFailure:failure?{assertion:failure.id,scenario:failure.scenarioId,cell:failure.cell,
            expected:failure.expected,observed:failure.observed,type:failure.type}:null};
      })};
    })};
  }
}





