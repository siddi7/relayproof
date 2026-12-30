import {useState} from "react";
import {Globe2} from "lucide-react";
import profile from "../../packages/browser-adapter/openrouter-profile.json";

const providerMessage = (status:number) => ({
  400:"OpenRouter rejected the request format.",
  401:"OpenRouter rejected this key. Check the key in model settings.",
  402:"OpenRouter declined the request under the account’s credit policy.",
  403:"The account or provider policy denied the request.",
  404:"INTELLECT-4 Free is unavailable on OpenRouter.",
  429:"OpenRouter’s free tier is rate limited. Wait before trying again.",
  502:"INTELLECT-4 returned HTTP 502 (Bad Gateway). Its upstream provider failed.",
  503:"INTELLECT-4 Free capacity is temporarily unavailable.",
  504:"INTELLECT-4 returned HTTP 504 (Gateway Timeout). Try again later."
} as Record<number,string>)[status] ?? "OpenRouter returned error "+status+".";

async function requestCompletion(key:string,toolCheck:boolean){
  const tool={type:"function",function:{name:"relayproof_connection_check",description:"Confirm the synthetic connection check. Call this tool.",parameters:{type:"object",properties:{},additionalProperties:false}}};
  return fetch(profile.router+"/chat/completions",{
    method:"POST",credentials:"omit",redirect:"error",cache:"no-store",referrerPolicy:"no-referrer",
    headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    signal:AbortSignal.timeout(45000),
    body:JSON.stringify({
      model:profile.model,max_tokens:512,reasoning_effort:"low",
      messages:[{role:"user",content:toolCheck?"Call relayproof_connection_check now.":"Reply with OK."}],
      ...(toolCheck?{tools:[tool],tool_choice:"auto"}:{})
    })
  });
}

export function OpenRouterPanel(){
  const [testing,setTesting]=useState(false);
  const [message,setMessage]=useState("");

  function configure(){
    const settings=document.querySelector<HTMLDetailsElement>("#agent-app .ns-settings");
    const keyInput=settings?.querySelector<HTMLInputElement>("#ns-key");
    const modelInput=settings?.querySelector<HTMLInputElement>("#ns-model");
    const routerInput=settings?.querySelector<HTMLInputElement>("#ns-router");
    if(!settings||!keyInput||!modelInput||!routerInput){
      setMessage("The agent runtime is starting. Try again when model settings appear.");
      return;
    }
    const key=keyInput.value.trim();
    if(!key.startsWith("sk-or-")){
      settings.open=true;
      keyInput.focus();
      setMessage("Enter an OpenRouter key in AI model settings.");
      return;
    }
    const advanced=settings.querySelector<HTMLDetailsElement>(".ns-settings-advanced");
    if(advanced)advanced.open=true;
    routerInput.value=profile.router;
    routerInput.dispatchEvent(new Event("input",{bubbles:true}));
    modelInput.value=profile.model;
    modelInput.dispatchEvent(new Event("input",{bubbles:true}));
    return {settings,key};
  }

  async function test(toolCheck:boolean){
    const setup=configure();
    if(!setup)return;
    setTesting(true);
    setMessage("Testing "+profile.label+"…");
    try{
      const response=await requestCompletion(setup.key,toolCheck);
      if(!response.ok){setMessage(providerMessage(response.status));return;}
      const completion=await response.json();
      if(completion.error){setMessage(providerMessage(Number(completion.error.code)||502));return;}
      const matchedModel=completion.model===profile.model||completion.model===profile.model.replace(/:free$/,"");
      if(!matchedModel){setMessage("The response did not identify the configured INTELLECT-4 model.");return;}
      const ok=completion.choices?.some((choice:{message?:{role?:string;content?:unknown;tool_calls?:{function?:{name?:string}}[]}})=>
        toolCheck?choice.message?.tool_calls?.some(call=>call.function?.name==="relayproof_connection_check"):
          choice.message?.role==="assistant"&&typeof choice.message.content==="string"&&choice.message.content.trim());
      setMessage(ok?(toolCheck?"INTELLECT-4 tool-calling check passed.":"Connected. INTELLECT-4 returned a completion.")+" Apply INTELLECT-4 to use the tested setup in chat.":"INTELLECT-4 responded without the expected "+(toolCheck?"tool call.":"assistant message."));
    }catch{setMessage("The INTELLECT-4 request could not finish. Check connectivity and provider availability.");}
    finally{setTesting(false);}
  }

  return <div className="router-panel" id="openrouter-recovery"><div className="router-icon"><Globe2 size={24}/></div>
    <div><h3>{profile.label} · OpenRouter</h3><p><code>{profile.model}</code></p><p>One fixed free model for chat and diagnostics. If the provider is temporarily unavailable, retry this same model.</p>
      {message&&<p role="status">{message}</p>}</div>
    <div className="router-controls">
      <button className="secondary" disabled={testing} onClick={()=>void test(false)}>Test free connection</button>
      <button className="secondary" disabled={testing} onClick={()=>void test(true)}>Test tool calling</button>
      <button className="primary" disabled={testing} onClick={()=>configure()?.settings.querySelector<HTMLButtonElement>("#ns-apply")?.click()}>Apply INTELLECT-4</button>
    </div>
  </div>;
}
