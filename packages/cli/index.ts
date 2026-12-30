import {readFile,writeFile} from "node:fs/promises";
import {validateContract} from "../contracts";
import type {Candidate} from "../core";
const args=process.argv.slice(2);
const option=(name:string)=>args[args.indexOf(name)+1];
const base=process.env.RELAYPROOF_API_URL??"http://127.0.0.1:4176";
const candidate=()=>{
  const v=option("--candidate");
  if(v!=="v1"&&v!=="v2"&&v!=="v3")throw Error("Choose --candidate v1|v2|v3");
  return v as Candidate;
};
async function request(path:string,body?:object){
  const response=await fetch(base+path,{method:body?"POST":"GET",headers:{...(body?{"Content-Type":"application/json"}:{}),...(process.env.RELAYPROOF_TOKEN?{Authorization:"Bearer "+process.env.RELAYPROOF_TOKEN}:{})},body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  if(!response.ok)throw Error(JSON.stringify(data));
  return data;
}
try{
  if(args[0]==="contract"&&args[1]==="validate"){
    const file=args[2];if(!file)throw Error("Supply contract file");
    const contract=validateContract(JSON.parse(await readFile(file,"utf8")));
    console.log(JSON.stringify({valid:true,id:contract.id,revision:contract.revision},null,2));
  }else if(args[0]==="impact"){
    console.log(JSON.stringify(await request("/api/v1/impact/"+candidate()),null,2));
  }else if(args[0]==="verify"){
    if(option("--mode")!=="fixture")throw Error("Use --mode fixture; trusted live CI runner is not configured");
    console.log(JSON.stringify(await request("/api/v1/verifications",{candidate:candidate()}),null,2));
  }else if(args[0]==="release"&&args[1]==="check"){
    const mode=option("--mode")==="fixture"?"fixture":"live";
    const result=await request("/api/v1/release/check",{candidate:candidate(),mode});
    console.log(JSON.stringify(result,null,2));
    process.exitCode=result.decision==="ELIGIBLE"?0:1;
  }else if(args[0]==="report"&&args[1]==="export"){
    const id=option("--run");if(!id)throw Error("Supply --run evidence ID");
    const report=await request("/api/v1/verifications/"+encodeURIComponent(id));
    const output=option("--out");
    if(output)await writeFile(output,JSON.stringify(report,null,2));
    else console.log(JSON.stringify(report,null,2));
  }else throw Error("Commands: contract validate <file>; impact --candidate v2; verify --candidate v2 --mode fixture; release check --candidate v2 --mode fixture; report export --run <id>");
}catch(error){console.error(error instanceof Error?error.message:"Command failed");process.exitCode=2;}
