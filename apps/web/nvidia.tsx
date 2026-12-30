import {useState} from "react";
import {Cpu} from "lucide-react";
import profile from "../../packages/browser-adapter/nvidia-profile.json";

type RelayStatus={enabled:boolean;model:string;remaining:number;dailyLimit:number};
export function NvidiaPanel(){
  const [status,setStatus]=useState<RelayStatus>();
  const [active,setActive]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  async function check(){
    setLoading(true);setError("");
    try{
      const [relay,manifest]=await Promise.all([fetch(profile.relayPath+"/status"),fetch("/agent-manifest.json")]);
      if(!relay.ok||!manifest.ok)throw Error("Unavailable");
      const information=await relay.json() as RelayStatus;
      const declaration=await manifest.json();
      setStatus(information);
      setActive(declaration.llm_router?.publisher_funded===true&&declaration.llm_router.base_url===location.origin+profile.relayPath);
    }catch{setError("The NVIDIA gateway status is unavailable.");}
    finally{setLoading(false);}
  }
  return <div className="router-panel"><div className="router-icon"><Cpu size={24}/></div>
    <div><h3>{profile.label}</h3><p><code>{profile.model}</code></p>
      <p>The operator-owned prototype relay is opt-in and has a strict request budget. Use synthetic demo data only. Never enter an NVIDIA API key in this browser form. To use your own NVIDIA key, run your local RelayProof gateway.</p>
      {status&&<p role="status">{status.enabled?(active?status.remaining+" of "+status.dailyLimit+" requests available today.":"Gateway enabled; the site has not selected its NVIDIA profile."):"Backup gateway disabled. Your own OpenRouter setup or recorded demo is available."}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>
    <div className="router-controls"><button className="secondary" disabled={loading} onClick={()=>void check()}>{loading?"Checking…":"Check NVIDIA status"}</button>
      {status?.enabled&&active&&<button className="primary" onClick={()=>document.getElementById("agent-app")?.dispatchEvent(new Event("relayproof:use-nvidia"))}>Use NVIDIA demo</button>}</div>
  </div>;
}
