import {boot} from "./runtime/index.js";
import {loadTabByokSetup,saveTabByokSetup} from "./runtime/byok.js";
const profile={"router":"https://openrouter.ai/api/v1","model":"prime-intellect/intellect-4:free","label":"INTELLECT-4 Free"};
const nim={"router":"https://integrate.api.nvidia.com/v1","model":"moonshotai/kimi-k3.1-pro","label":"NVIDIA NIM · Kimi K3.1 Pro","relayPath":"/nim/v1"};
const isOpenRouter=key=>typeof key==="string"&&key.trim().startsWith("sk-or-");
const isNvidiaKey=key=>typeof key==="string"&&key.trim().startsWith("nvapi-");
const pin=(setup)=>({...setup,router:profile.router,model:profile.model});
try {
  const previous=loadTabByokSetup();
  if(isNvidiaKey(previous.key))saveTabByokSetup({key:"",router:"",model:""});
  else if(isOpenRouter(previous.key)&&(previous.model!==profile.model||previous.router!==profile.router))saveTabByokSetup(pin(previous));
  const {engine}=await boot("#agent-app",{originUrl:new URL("./",import.meta.url).href,sandboxWorkerUrl:new URL("./runtime/sandbox-worker.js",import.meta.url).href});
  const status=document.querySelector("#assistant-status");
  const root=document.querySelector("#agent-app");
  const key=root.querySelector("#ns-key"),router=root.querySelector("#ns-router"),model=root.querySelector("#ns-model");
  const publisher=engine.top?.manifest?.llm_router?.publisher_funded===true&&engine.top.manifest.llm_router.base_url?.endsWith(nim.relayPath);
  const rejectNvidiaKey=()=>{
    if(!key||!isNvidiaKey(key.value))return false;
    key.value="";
    status.textContent="Keep your NVIDIA key in your local gateway secret file. This browser form is for supported BYOK routers.";
    return true;
  };
  const pinFields=()=>{
    if(!key||!router||!model)return;
    if(rejectNvidiaKey())return;
    const fixed=isOpenRouter(key.value);
    router.readOnly=fixed;model.readOnly=fixed;
    if(fixed){
      if(router.value!==profile.router){router.value=profile.router;router.dispatchEvent(new Event("input",{bubbles:true}));}
      if(model.value!==profile.model){model.value=profile.model;model.dispatchEvent(new Event("input",{bubbles:true}));}
    }
  };
  key?.addEventListener("input",rejectNvidiaKey,true);
  key?.addEventListener("input",pinFields);
  root.querySelector("#ns-profile")?.addEventListener("change",pinFields);
  root.querySelector("#ns-apply")?.addEventListener("click",pinFields,true);
  root.querySelector("#ns-save-profile")?.addEventListener("click",pinFields,true);
  root.addEventListener("relayproof:use-nvidia",()=>{
    if(publisher){
      saveTabByokSetup({key:"",router:"",model:""});
      location.reload();
    }
  });
  pinFields();
  if(isOpenRouter(engine.byokKey)&&(engine.modelOverride!==profile.model||engine.routerOverride!==profile.router)){
    saveTabByokSetup(pin({key:engine.byokKey}));
    const stored=loadTabByokSetup();
    if(stored.router===profile.router&&stored.model===profile.model){status.textContent="Applying "+profile.label+"…";location.reload();}
    else {root.querySelector("#ns-send").disabled=true;status.textContent="Apply the pinned OpenRouter model in AI model settings.";}
  }else status.textContent=engine.byokKey&&engine.byokKey!=="demo"?(isOpenRouter(engine.byokKey)?profile.label+" configured":"Assistant ready"):publisher?nim.label+" · bounded operator gateway":"Configure your router key in AI model settings.";
} catch(error) { document.querySelector("#assistant-status").textContent="Assistant startup failed. The page remains available."; console.error(error); }