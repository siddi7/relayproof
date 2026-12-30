import {useState} from "react";
import {Globe2} from "lucide-react";

const router = "https://openrouter.ai/api/v1";
const freeRouter = "openrouter/free";
const freeModel = (model:string) => model===freeRouter || /^[\w.-]+\/[\w.-]+:free$/.test(model);
const providerMessage = (status:number) => ({
  401:"OpenRouter rejected this key.", 402:"OpenRouter declined the request under the account’s credit policy.",
  403:"The account or provider policy denied the request.",
  404:"No compatible model endpoint is available. Try automatic free routing.",
  429:"OpenRouter’s free tier is rate limited. Try later.",
  502:"The upstream model returned HTTP 502 (Bad Gateway). Find another available free model.",
  503:"Free-model capacity is unavailable. Try later.",
  504:"The upstream model returned HTTP 504 (Gateway Timeout). Find another available free model."
} as Record<number,string>)[status] ?? "OpenRouter returned error " + status + ".";
type CatalogModel={id:string;pricing?:{prompt?:string;completion?:string;request?:string};supported_parameters?:string[]};
const preferredModels=["google/gemma-4-26b-a4b-it:free","google/gemma-4-31b-it:free","nvidia/nemotron-3.5-lightning:free","z-ai/glm-5.3:free"];

async function requestCompletion(key:string,model:string,toolCheck=false){
  const tool={type:"function",function:{name:"relayproof_connection_check",description:"Confirm the synthetic connection check. Call this tool.",parameters:{type:"object",properties:{},additionalProperties:false}}};
  return fetch(router + "/chat/completions", {
    method:"POST",credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",
    headers:{Authorization:"Bearer " + key,"Content-Type":"application/json"},
    signal:AbortSignal.timeout(toolCheck?25000:45000),
    body:JSON.stringify({model,max_tokens:toolCheck?256:64,messages:[{role:"user",content:toolCheck?"Call relayproof_connection_check now.":"Reply with OK."}],...(toolCheck?{tools:[tool],tool_choice:"auto"}:{})})
  });
}

export function OpenRouterPanel() {
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");

  function applyFreeModel(){
    const settings=document.querySelector<HTMLDetailsElement>("#agent-app .ns-settings");
    const key=settings?.querySelector<HTMLInputElement>("#ns-key");
    const endpoint=settings?.querySelector<HTMLInputElement>("#ns-router")?.value.trim().replace(/\/$/,"");
    const model=settings?.querySelector<HTMLInputElement>("#ns-model")?.value.trim()??"";
    if(!key?.value.trim().startsWith("sk-or-")||endpoint!==router||!freeModel(model)){
      setMessage("Enter an OpenRouter key and select a free model before applying.");
      return;
    }
    settings?.querySelector<HTMLButtonElement>("#ns-apply")?.click();
  }

  async function configureOrTest(action:"select"|"test"|"recover") {
    const settings = document.querySelector<HTMLDetailsElement>("#agent-app .ns-settings");
    const input = settings?.querySelector<HTMLInputElement>("#ns-key");
    const routerInput = settings?.querySelector<HTMLInputElement>("#ns-router");
    const key = input?.value.trim();
    const modelInput = settings?.querySelector<HTMLInputElement>("#ns-model");
    if (!settings || !input || !routerInput || !modelInput) {
      setMessage("The agent runtime is starting. Try again when model settings appear.");
      return;
    }
    if (!key?.startsWith("sk-or-")) {
      settings.open = true;
      input.focus();
      setMessage("Enter an OpenRouter key in AI model settings. Check that the provider URL is https://openrouter.ai/api/v1, then test again.");
      return;
    }
    if(routerInput.value.trim().replace(/\/$/,"")!==router){
      if(action==="test"){setMessage("Select the OpenRouter free router before testing this key.");return;}
      routerInput.value=router;
      routerInput.dispatchEvent(new Event("input",{bubbles:true}));
    }
    const selectModel=(model:string)=>{
      const advanced=settings.querySelector<HTMLDetailsElement>(".ns-settings-advanced");
      if(advanced)advanced.open=true;
      modelInput.value=model;
      modelInput.dispatchEvent(new Event("input",{bubbles:true}));
    };
    if(action==="select"){
      selectModel(freeRouter);
      setMessage("Automatic free routing selected. Choose Save and start to apply it to chat.");
      return;
    }
    if(action==="recover"){
      setTesting(true);
      setMessage("Checking OpenRouter’s current free tool-capable models…");
      try{
        const response=await fetch(router+"/models",{credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
        if(!response.ok){setMessage(providerMessage(response.status));return;}
        const {data}=await response.json() as {data:CatalogModel[]};
        const eligible=data.filter(entry=>entry.id.endsWith(":free")&&entry.supported_parameters?.includes("tools")&&Number(entry.pricing?.prompt)===0&&Number(entry.pricing?.completion)===0&&Number(entry.pricing?.request??0)===0);
        const ordered=[...preferredModels,...eligible.map(entry=>entry.id)].filter((id,index,list)=>list.indexOf(id)===index&&eligible.some(entry=>entry.id===id)&&id!==modelInput.value.trim()).slice(0,3);
        if(!ordered.length){setMessage("No other zero-price tool-capable model is listed right now.");return;}
        const attempts:string[]=[];
        for(const id of ordered){
          setMessage("Testing free model "+id+" ("+(attempts.length+1)+"/"+ordered.length+")…");
          try{
            const result=await requestCompletion(key,id,true);
            if([401,402,403,429].includes(result.status)){setMessage(providerMessage(result.status));return;}
            if(!result.ok){attempts.push(id+" · HTTP "+result.status);continue;}
            const completion=await result.json();
            const error=Number(completion.error?.code);
            if([401,402,403,429].includes(error)){setMessage(providerMessage(error));return;}
            if(completion.choices?.some((choice:{message?:{tool_calls?:{function?:{name?:string}}[]}})=>choice.message?.tool_calls?.some(call=>call.function?.name==="relayproof_connection_check"))){
              selectModel(id);
              setMessage("Tool-calling check passed on "+id+". Choose Apply free model. The chat will use this tested free model.");
              return;
            }
            attempts.push(id+" · no tool call");
          }catch{attempts.push(id+" · network/timeout");}
        }
        setMessage("Free-model recovery exhausted: "+attempts.join("; ")+". Try later or inspect the completed demo.");
      }catch{setMessage("Could not load the public OpenRouter model catalog. Check your connection.");}
      finally{setTesting(false);}
      return;
    }
    const model=modelInput.value.trim();
    if(!freeModel(model)){
      setMessage("Select a free model or use automatic free routing before testing.");
      return;
    }
    setTesting(true);
    setMessage("Waiting for OpenRouter…");
    try {
      const response = await requestCompletion(key,model);
      if (!response.ok) {
        setMessage(providerMessage(response.status));
        return;
      }
      const completion = await response.json();
      if(completion.error){
        setMessage(providerMessage(Number(completion.error.code)||502));
        return;
      }
      if (!completion.choices?.some((choice:{message?:{role?:string;content?:unknown}})=>choice.message?.role === "assistant" && typeof choice.message.content==="string" && choice.message.content.trim())) {
        setMessage("OpenRouter responded without a completed assistant message.");
        return;
      }
      setMessage("Connected. OpenRouter returned a free-model completion" + (typeof completion.model==="string" ? " from " + completion.model : "") + ".");
    } catch {
      setMessage("The free-model request could not finish. Check connectivity and try again.");
    } finally {
      setTesting(false);
    }
  }

  return <div className="router-panel" id="openrouter-recovery"><div className="router-icon"><Globe2 size={24}/></div>
    <div><h3>OpenRouter free models</h3><p>Recover from gateway errors by testing up to three other zero-price, tool-capable models. Save and start applies the successful model to chat.</p>
      {message && <p role="status">{message}</p>}</div>
    <div className="router-controls"><button className="secondary" disabled={testing} onClick={()=>void configureOrTest("select")}>Use automatic free router</button>
    <button className="secondary" disabled={testing} onClick={()=>void configureOrTest("test")}>Test free connection</button>
    <button className="primary" disabled={testing} onClick={()=>void configureOrTest("recover")}>{testing ? "Checking models…" : "Find working free model"}</button>
    <button className="secondary" disabled={testing} onClick={applyFreeModel}>Apply free model</button></div>
  </div>;
}
