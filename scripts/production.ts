import {createReadStream} from "node:fs";
import {readFile,realpath,stat} from "node:fs/promises";
import {resolve,relative,sep,extname,basename} from "node:path";
import {buildApi} from "../apps/api/server";
import {candidates} from "../apps/api/registry";
import {pool} from "../apps/api/db";

const origins=["RELAYPROOF_WEB_ORIGIN","RELAYPROOF_SUPPLIER_ORIGIN","RELAYPROOF_LOGISTICS_ORIGIN"].map(name=>{
  const value=process.env[name];
  if(!value)throw Error(name+" must be configured.");
  const url=new URL(value);
  if(url.origin!==value||url.username||url.password||url.protocol!=="https:"&&!(process.env.RELAYPROOF_PRODUCTION_TEST==="1"&&["localhost","127.0.0.1"].includes(url.hostname)))throw Error("Invalid deployment origin: "+name);
  return url.origin;
});
if(new Set(origins).size!==origins.length)throw Error("Each agent site requires a distinct origin.");
if(!process.env.DATABASE_URL)throw Error("DATABASE_URL is required.");
process.env.RELAYPROOF_LOCAL_DEMO="0";
const root=await realpath("dist/web");
const manifest=JSON.parse(await readFile(resolve(root,"agent-manifest.json"),"utf8")) as {allowed_peers?:string[]};
if(!origins.slice(1).every(origin=>manifest.allowed_peers?.includes(origin))||manifest.allowed_peers?.length!==2)throw Error("Built manifest does not match configured peer origins. Regenerate and rebuild the bundles.");
const {app,registry}=await buildApi();
const within=(file:string)=>{
  const path=relative(root,file);
  return path!==".."&&!path.startsWith(".."+sep)&&!path.startsWith(sep);
};
const types:Record<string,string>={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".svg":"image/svg+xml",".webm":"video/webm",".woff2":"font/woff2",".wasm":"application/wasm",".txt":"text/plain; charset=utf-8"};
app.get("/*",{config:{rateLimit:false}},async(request,reply)=>{
  const pathname=decodeURIComponent(new URL(request.url,"http://localhost").pathname);
  let file:string;
  try{
    file=await realpath(resolve(root,"."+pathname));
    if(!within(file))return reply.code(404).send();
    if((await stat(file)).isDirectory())file=await realpath(resolve(file,"index.html"));
    if(!within(file))return reply.code(404).send();
  }catch{return reply.code(404).send();}
  const metadata=await stat(file);
  if(!metadata.isFile())return reply.code(404).send();
  const name=basename(file);
  reply.type(types[extname(file)]??"application/octet-stream").header("X-Content-Type-Options","nosniff");
  reply.header("Cache-Control",pathname.startsWith("/assets/")&&name!=="index.html"?"public, max-age=31536000, immutable":"no-cache");
  if(["agent-manifest.json","links.json","agent-mcp.json","nsdeploy.json","nsdeploy-agent.json"].includes(name)||name.endsWith(".network.json"))reply.header("Access-Control-Allow-Origin","*");
  if(name==="sandbox-worker.js")reply.header("Content-Security-Policy","default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'");
  if(extname(file)===".html")reply.header("Content-Security-Policy",[
    "default-src 'self'","script-src 'self' blob:","style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:",
    "connect-src 'self' "+origins.slice(1).join(" ")+" https://openrouter.ai https://api.otari.ai https://eu.api.otari.ai https://generativelanguage.googleapis.com https://api.groq.com https://api.openai.com https://api.anthropic.com",
    "frame-src 'self' "+origins.slice(1).join(" "),"worker-src 'self' blob:","media-src 'self' blob:","object-src 'none'","base-uri 'self'"
  ].join("; "));
  reply.header("Accept-Ranges","bytes");
  const range=request.headers.range;
  if(range&&range.startsWith("bytes=")){
    const match=/^bytes=(\d+)-(\d*)$/.exec(range);
    if(!match)return reply.code(416).header("Content-Range","bytes */"+metadata.size).send();
    const start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),metadata.size-1):metadata.size-1;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=metadata.size)return reply.code(416).header("Content-Range","bytes */"+metadata.size).send();
    return reply.code(206).header("Content-Range",`bytes ${start}-${end}/${metadata.size}`).header("Content-Length",end-start+1).send(createReadStream(file,{start,end}));
  }
  return reply.header("Content-Length",metadata.size).send(createReadStream(file));
});
// Seed only current synthetic contexts; existing fresh FAIL evidence remains
// valid and is never replaced merely because the gate is blocked.
async function refreshFixtures(){
  for(const candidate of candidates){
    const result=await registry.check(candidate,"fixture");
    if(result.checks.some(check=>["NOT_TESTED","STALE"].includes(check.status)))await registry.verify(candidate);
  }
}
await refreshFixtures();
const timer=setInterval(()=>{void refreshFixtures().catch(()=>console.error("Fixture refresh failed"));},5*60*1000);
timer.unref();
app.addHook("onClose",async()=>{clearInterval(timer);await pool.end();});
await app.listen({host:process.env.RELAYPROOF_PRODUCTION_TEST==="1"?"127.0.0.1":"0.0.0.0",port:Number(process.env.PORT??8080)});
console.log("RelayProof read-only production site ready");
for(const signal of ["SIGINT","SIGTERM"] as const)process.once(signal,()=>{void app.close();});
