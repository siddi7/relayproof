import http from "node:http";
import {readFile,realpath,stat} from "node:fs/promises";
import {resolve,relative,extname,sep,basename} from "node:path";
const root=await realpath(process.argv[2]??"");
const port=Number(process.argv[3]); const proxyApi=process.argv.includes("--api-proxy");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".wasm":"application/wasm",".json":"application/json; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".txt":"text/plain",".md":"text/plain",".woff2":"font/woff2"};
http.createServer(async(req,res)=>{
  try{
    if(proxyApi&&req.url?.startsWith("/api/")) { const headers={...req.headers}; delete headers.cookie; delete headers.authorization; const upstream=http.request({host:"127.0.0.1",port:4176,path:req.url,method:req.method,headers},r=>{res.writeHead(r.statusCode??502,r.headers);r.pipe(res);});upstream.on("error",()=>res.writeHead(502).end("Control plane unavailable"));req.pipe(upstream);return; } if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405).end();return;}
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    let file=await realpath(resolve(root,"."+pathname));
    const within=p=>{const rel=relative(root,p);return rel!==".."&&!rel.startsWith(".."+sep)&&!rel.startsWith("\\");};
    if(!within(file)){res.writeHead(403).end();return;}
    if((await stat(file)).isDirectory())file=await realpath(resolve(file,"index.html"));
    if(!within(file)){res.writeHead(403).end();return;}
    const content=await readFile(file);
    const name=basename(file);
    const headers={"Content-Type":types[extname(file)]??"application/octet-stream","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
    if(["agent-manifest.json","links.json","agent-mcp.json","nsdeploy.json","nsdeploy-agent.json"].includes(name)||name.endsWith(".network.json"))headers["Access-Control-Allow-Origin"]="*";
    if(name==="sandbox-worker.js")headers["Content-Security-Policy"]="default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";
    res.writeHead(200,headers).end(req.method==="HEAD"?undefined:content);
  }catch{res.writeHead(404).end("Not found");}
}).listen(port,"127.0.0.1",()=>console.log("Peer ready on http://localhost:"+port));


