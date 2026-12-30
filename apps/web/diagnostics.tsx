import {useEffect,useState} from "react";
import {Activity,CheckCircle2,ChevronDown,ChevronRight,Globe2,Radio,ShieldCheck,TriangleAlert} from "lucide-react";
import type {Candidate} from "../../packages/core";
import {api,Badge,dateLabel,money,short,title,type Data} from "./ui";

type Observation={cell:string;scenarioId:string;version:string;wording:string;verdict:string;exact:boolean;consent:boolean;expected?:{totalMinor?:number;decision?:string};finalFacts?:{totalMinor?:number;decision?:string};artifacts?:Record<string,string>;groundedReceipts?:{tool:string;facts:unknown}[];modelRequests?:number};
type ProbeRecord={id:string;created_at:string;observations:{context:{candidate:Candidate;mode:string;profile?:string;versions:Record<string,{artifact_digest:string}>};observations:Observation[];reports?:{contractId:string;verdict:string}[];releaseEligible:boolean}};
export function BrowserDiagnostics({data,candidate}:{data:Data;candidate:Candidate}){
  const [records,setRecords]=useState<ProbeRecord[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    api<{records:ProbeRecord[]}>("/api/v1/browser-probes").then(result=>{if(active)setRecords(result.records);}).catch(()=>{if(active)setError("Browser diagnostics could not be loaded.");}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  const filtered=records.filter(record=>record.observations.context.candidate===candidate);
  return <section className="panel browser-diagnostics">
    <div className="panel-head"><div><h2>Browser probe diagnostics</h2><p>Persisted cross-origin receipts and artifact verification.</p></div><span className="tag cyan"><Radio size={14}/> Browser execution</span></div>
    {loading?<div className="empty"><Activity className="pulse" size={24}/>Loading diagnostics…</div>:error?<div className="alert" role="alert"><TriangleAlert size={16}/>{error}</div>:!filtered.length?<div className="empty"><Globe2 size={25}/><strong>No browser diagnostic for {candidate}</strong><p>Run the approved browser worker to capture peer observations.</p></div>:filtered.map(record=>{
      const batch=record.observations;
      const observations=batch.observations;
      const matches=observations.filter(o=>o.exact).length;
      const pass=observations.filter(o=>o.verdict==="PASS").length;
      const fail=observations.filter(o=>o.verdict==="FAIL").length;
      const current=batch.context.versions[candidate]?.artifact_digest===data.versions[candidate]?.artifact_digest;
      const modelRequests=observations.reduce((n,o)=>n+(o.modelRequests??0),0);
      return <details key={record.id} className="probe-card">
        <summary><span className="probe-icon"><Globe2 size={19}/></span><div><strong>{title(batch.context.profile??"Canonical")} browser probe · {candidate}</strong><small>{title(batch.context.mode)} · {dateLabel(record.created_at)}</small></div><span className="tag">{current?"Current supplier artifact":"Historical supplier artifact"}</span><ChevronDown size={17}/></summary>
        <div className="probe-body"><div className="probe-metrics"><div><strong>{observations.length}</strong><small>Observed cells</small></div><div><strong className="green">{matches}/{observations.length}</strong><small>Artifact matches</small></div><div><strong className="red">{fail}</strong><small>Failed cells</small></div><div><strong>{modelRequests}</strong><small>Model requests</small></div></div>
          <div className="probe-distribution"><i className="pass-fill" style={{width:pass/Math.max(observations.length,1)*100+"%"}}/><i className="fault-fill" style={{width:fail/Math.max(observations.length,1)*100+"%"}}/></div>
          <div className="probe-note"><ShieldCheck size={16}/>{batch.context.mode==="scripted-browser"?"Scripted inference · diagnostic only · live policy requires real-model evidence.":"Live browser observations · verify the exact release policy separately."}</div>
          <div className="table-scroll"><table><thead><tr><th>Cell</th><th>Consent</th><th>Artifact</th><th>Reported facts</th><th>Verdict</th></tr></thead><tbody>{observations.map(o=><tr key={o.cell}><td><strong>{o.cell}</strong></td><td>{o.consent?<span className="inline-status green"><CheckCircle2 size={15}/> Approved</span>:"Missing"}</td><td>{o.exact?"Matched":"Unverified"}</td><td>{o.finalFacts?.decision??"Unknown"}{o.finalFacts?.totalMinor!==undefined&&<small>{money(o.finalFacts.totalMinor)}</small>}</td><td><Badge status={o.verdict}/></td></tr>)}</tbody></table></div>
          <details className="probe-raw"><summary>Artifact hashes and grounded receipts <ChevronRight size={15}/></summary><pre className="code">{JSON.stringify(observations.map(o=>({cell:o.cell,artifacts:o.artifacts,receipts:o.groundedReceipts})),null,2)}</pre></details>
          <p className="mono muted">Batch {short(record.id)}</p>
        </div>
      </details>;
    })}
  </section>;
}
