import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import {createHash,timingSafeEqual} from "node:crypto";
import {pool} from "./db";
import {migrate} from "./migrate";
import {Registry,candidates} from "./registry";
import {createProbe,completeProbe,recentProbes,createProbeSchema,completeProbeSchema} from "./probes";
import type {ProbeResult} from "../../packages/browser-adapter/probe";
import type {Candidate} from "../../packages/core";
import {registerNvidiaRelay} from "./nvidia-relay";

const candidateSchema={type:"object",additionalProperties:false,required:["candidate"],properties:{candidate:{enum:candidates}}} as const;
const checkSchema={type:"object",additionalProperties:false,required:["candidate"],properties:{candidate:{enum:candidates},mode:{enum:["fixture","live"]}}} as const;
export async function buildApi(){
  await migrate();
  const registry=new Registry();
  await registry.seed();
  const app=Fastify({logger:false,bodyLimit:64*1024,requestTimeout:15000,ajv:{customOptions:{removeAdditional:false,coerceTypes:false}}});
  await app.register(rateLimit,{max:120,timeWindow:"1 minute"});
  registerNvidiaRelay(app);
  function authorized(header: string|undefined, token=process.env.RELAYPROOF_TOKEN){

    if(!token||!header?.startsWith("Bearer "))return false;
    return timingSafeEqual(createHash("sha256").update(header.slice(7)).digest(),createHash("sha256").update(token).digest());
  }
  const runnerAuthorized=(header:string|undefined)=>!!process.env.RELAYPROOF_RUNNER_TOKEN&&process.env.RELAYPROOF_RUNNER_TOKEN!==process.env.RELAYPROOF_TOKEN&&authorized(header,process.env.RELAYPROOF_RUNNER_TOKEN);
  app.post<{Body:{candidate:Candidate;mode:ProbeResult["mode"];profile?:"canonical"|"full"}}>("/api/v1/runner/jobs",{schema:{body:createProbeSchema},config:{rateLimit:{max:5,timeWindow:"1 minute"}}},async(request,reply)=>{if(!runnerAuthorized(request.headers.authorization))return reply.code(401).send({code:"RUNNER_TOKEN_REQUIRED"});if(request.body.candidate==="v1")return reply.code(400).send({code:"CANDIDATE_REQUIRED"});try{return reply.code(201).send(await createProbe(registry,request.body.candidate,request.body.mode,request.body.profile??"canonical"));}catch{return reply.code(403).send({code:"RUNNER_SCOPE_DENIED"});}});
  app.post<{Params:{id:string};Body:{results:ProbeResult[]}}>("/api/v1/runner/jobs/:id/complete",{schema:{body:completeProbeSchema},bodyLimit:256*1024},async(request,reply)=>{if(!runnerAuthorized(request.headers.authorization))return reply.code(401).send({code:"RUNNER_TOKEN_REQUIRED"});if(!/^[0-9a-f-]{36}$/.test(request.params.id))return reply.code(400).send({code:"INVALID_JOB_ID"});try{return await completeProbe(request.params.id,request.body.results);}catch{return reply.code(400).send({code:"INVALID_OR_COMPLETED_JOB"});}});
  app.get("/api/v1/browser-probes",async()=>({records:await recentProbes()}));
  app.get("/health",async()=>({status:"ok"}));
  app.get("/ready",async()=>{await pool.query("SELECT 1");return {database:"postgresql",status:"ready"};});
  app.get("/api/v1/demo",async()=>({...await registry.summary(),demoWritable:process.env.RELAYPROOF_LOCAL_DEMO==="1",browserProbes:(await recentProbes()).map(r=>({id:r.id,createdAt:r.created_at,mode:r.observations.context.mode,results:r.observations.observations.map((o:{cell:string;verdict:string;exact:boolean})=>({cell:o.cell,verdict:o.verdict,exact:o.exact}))}))}));
  app.get("/api/v1/networks",async()=>registry.versions);
  app.get("/api/v1/demo/preview",async()=>({...await registry.fixturePreviews(),demoWritable:process.env.RELAYPROOF_LOCAL_DEMO==="1"}));
  app.get("/api/v1/agent/evidence",async()=>registry.agentEvidence());
  const registrationSchema={type:"object",additionalProperties:false,required:["knownNetwork"],properties:{knownNetwork:{enum:[...candidates,"logistics"]}}};
  app.post<{Body:{knownNetwork:string}}>("/api/v1/networks",{schema:{body:registrationSchema}},async(request,reply)=>{if(!authorized(request.headers.authorization))return reply.code(401).send({code:"TOKEN_REQUIRED"});return reply.code(201).send(await registry.registerKnown(request.body.knownNetwork));});
  app.post<{Params:{id:string};Body:{knownNetwork:string}}>("/api/v1/networks/:id/versions",{schema:{body:registrationSchema}},async(request,reply)=>{if(!authorized(request.headers.authorization))return reply.code(401).send({code:"TOKEN_REQUIRED"});if(registry.versions[request.body.knownNetwork]?.networkUuid!==request.params.id)return reply.code(404).send({code:"UNKNOWN_NETWORK"});return reply.code(201).send(await registry.registerKnown(request.body.knownNetwork));});
  app.get("/api/v1/contracts",async()=>registry.revisions.map(r=>r.document));
  app.post("/api/v1/contracts",async(request,reply)=>{if(!authorized(request.headers.authorization))return reply.code(401).send({code:"TOKEN_REQUIRED"});try{return reply.code(201).send(await registry.publishContract(request.body));}catch(error){return reply.code(400).send({code:"INVALID_CONTRACT",message:error instanceof Error?error.message:"Invalid contract"});}});
  app.get<{Params:{id:string}}>("/api/v1/dependencies/:id",async(request,reply)=>{const key=Object.keys(registry.versions).find(k=>k===request.params.id||registry.versions[k]?.id===request.params.id||registry.versions[k]?.networkUuid===request.params.id);if(!key)return reply.code(404).send({code:"UNKNOWN_NETWORK"});return {graphDigest:registry.graphDigest,impact:registry.affected()};});
  app.get<{Params:{versionId:string}}>("/api/v1/impact/:versionId",async(request,reply)=>{
    if(!candidates.some(c=>c===request.params.versionId||registry.versions[c]?.id===request.params.versionId))return reply.code(404).send({code:"UNKNOWN_VERSION"});
    return registry.affected();
  });
  app.get("/api/v1/compatibility",async()=>({records:await registry.records()}));
  app.get<{Params:{id:string}}>("/api/v1/verifications/:id",async(request,reply)=>{
    const record=await registry.record(request.params.id);
    return record??reply.code(404).send({code:"UNKNOWN_EVIDENCE"});
  });
  app.get<{Params:{id:string}}>("/api/v1/verifications/:id/trace",async(request,reply)=>{
    const record=await registry.record(request.params.id);
    return record?{cells:record.report.cells}:reply.code(404).send({code:"UNKNOWN_EVIDENCE"});
  });
  app.post<{Body:{candidate:Candidate}}>("/api/v1/verifications",{schema:{body:candidateSchema}},async(request,reply)=>{
    if(!authorized(request.headers.authorization))return reply.code(401).send({code:"TOKEN_REQUIRED"});
    return registry.verify(request.body.candidate);
  });
  app.post<{Body:{candidate:Candidate}}>("/api/v1/demo/verify",{schema:{body:candidateSchema},config:{rateLimit:{max:10,timeWindow:"1 minute"}}},async(request,reply)=>{
    // This is a bounded synthetic-only local sandbox. The public deployment is read-only by default.
    const allowedOrigin=process.env.RELAYPROOF_WEB_ORIGIN??"http://127.0.0.1:4173";
    if(process.env.RELAYPROOF_LOCAL_DEMO!=="1"||!["127.0.0.1","::1","::ffff:127.0.0.1"].includes(request.ip)||request.headers.origin!==allowedOrigin)
      return reply.code(403).send({code:"DEMO_READ_ONLY"});
    return registry.verify(request.body.candidate);
  });
  app.post<{Body:{candidate:Candidate;mode?:"fixture"|"live"}}>("/api/v1/release/check",{schema:{body:checkSchema}},async(request)=>registry.check(request.body.candidate,request.body.mode??"live",authorized(request.headers.authorization)));
  app.setErrorHandler((error,request,reply)=>{
    if(error instanceof Error && "statusCode" in error && typeof error.statusCode==="number" && error.statusCode<500) return reply.code(error.statusCode).send({code:"INVALID_REQUEST",message:error.message,requestId:request.id});
    console.error("Control plane operation failed",request.id,error instanceof Error?error.message:"Unknown error");
    return reply.code(500).send({code:"CONTROL_PLANE_ERROR",requestId:request.id});
  });
  return {app,registry};
}
if(process.argv[1]?.endsWith("server.ts")){
  const {app}=await buildApi();
  await app.listen({host:"127.0.0.1",port:Number(process.env.API_PORT??4176)});
  console.log("RelayProof API ready on port "+(process.env.API_PORT??4176));
}







