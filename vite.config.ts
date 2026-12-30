import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {resolve} from "node:path";
export default defineConfig({
  root:resolve("apps/web"),publicDir:resolve("apps/web/public"),
  plugins:[react(),{name:"oaw-public-cors",configureServer(server){server.middlewares.use((req,res,next)=>{
    const path=req.url?.split("?")[0]??"";
    if(path.startsWith("/nim/")&&req.headers.authorization){res.statusCode=403;res.end("The NVIDIA relay does not accept visitor API keys.");return;}
    if(/^\/(agent-manifest\.json|links\.json|agent-mcp\.json|relayproof\.network\.json|\.well-known\/nsdeploy(-agent)?\.json)$/.test(path))res.setHeader("Access-Control-Allow-Origin","*");
    next();
  });}}],
  server:{host:"127.0.0.1",port:4173,strictPort:true,proxy:{"/api":{target:"http://127.0.0.1:4176",configure(proxy){proxy.on("proxyReq",request=>{request.removeHeader("cookie");request.removeHeader("authorization");});}},"/nim":{target:"http://127.0.0.1:4176",configure(proxy){proxy.on("proxyReq",request=>request.removeHeader("cookie"));}},"/health":"http://127.0.0.1:4176"}},
  build:{outDir:resolve("dist/web"),emptyOutDir:true}
});

