import {spawn, type ChildProcess} from "node:child_process";
import {resolve} from "node:path";
const children:ChildProcess[]=[];
const start=(args:string[],env:NodeJS.ProcessEnv=process.env)=>{
  const child=spawn(process.execPath,args,{stdio:"inherit",env});
  children.push(child);
  child.on("exit",code=>{if(code!==0&&code!==null){console.error("Service exited",code);for(const c of children)c.kill();process.exitCode=code;}});
};
const tsx=resolve("node_modules/tsx/dist/cli.mjs");
const serve=resolve("scripts/serve-peer.mjs");
start([tsx,"apps/api/server.ts"],{...process.env,RELAYPROOF_LOCAL_DEMO:"1"});
const publicEnvironment={...process.env};
delete publicEnvironment.NVIDIA_API_KEY;
delete publicEnvironment.RELAYPROOF_NVIDIA_RELAY_ENABLED;
start([resolve("node_modules/vite/bin/vite.js")],publicEnvironment);
start([serve,"apps/supplier-peer/public","4174"],publicEnvironment);
start([serve,"apps/logistics-peer/public","4175"],publicEnvironment);
for(const signal of ["SIGINT","SIGTERM"] as const) process.on(signal,()=>{for(const child of children)child.kill();});

