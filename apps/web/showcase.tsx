import {ArrowRight, Check, CheckCircle2, ChevronRight, Circle, Download, FileCode2, GitBranch, GitCompareArrows, Hash, LoaderCircle, Play, RotateCcw, ShieldAlert, ShieldCheck, XCircle} from "lucide-react";
import type {Candidate} from "../../packages/core";
import {Badge,contractTitles,dateLabel,downloadJson,money,scenarioCell,short,versionInfo,versionList,type Data,type RunResult} from "./ui";

export type Stage={status:"pending"|"running"|"complete"|"error";result?:RunResult;error?:string};
export type Rehearsal=Record<Candidate,Stage>;
export function emptyRehearsal():Rehearsal{
  return {v1:{status:"pending"},v2:{status:"pending"},v3:{status:"pending"}};
}
const stepIcon={v1:ShieldCheck,v2:ShieldAlert,v3:GitCompareArrows};

export function RehearsalHero({data,onStart,onOpen,busy}:{data:Data;onStart:()=>void;onOpen:()=>void;busy:boolean}){
  const impacted=data.impact.affected.length; const sameDefinition=data.versions.v1?.network_digest===data.versions.v2?.network_digest; const changedBundle=data.versions.v1?.artifact_digest!==data.versions.v2?.artifact_digest;
  return <section className="hero reveal">
    <div className="hero-copy">
      <div className="kicker"><span className="live-dot"/> INTERACTIVE RELEASE REHEARSAL</div>
      <h2>Catch a breaking change<br className="desktop-break"/> <span>before it reaches production.</span></h2>
      <p>One supplier changes its behavior. Verify {impacted} affected consumer contracts, inspect the regression, then prove the repair with fresh evidence.</p>
      <div className="hero-actions">
        <button className="primary hero-cta" onClick={data.demoWritable===false?onOpen:onStart} disabled={busy}><Play size={17} fill="currentColor"/> {data.demoWritable===false?"View completed run":"Run full demo"} <ArrowRight size={17}/></button>
        {data.demoWritable!==false&&<button className="ghost-button" onClick={onOpen}>View rehearsal <ChevronRight size={16}/></button>}
      </div>
      <div className="hero-foot"><CheckCircle2 size={14}/> No key needed <span/> Synthetic fixture policy{sameDefinition&&changedBundle&&<><span/><FileCode2 size={14}/> Same network definition, changed bundle</>}</div>
    </div>
    <div className="hero-visual" aria-label="Current saved fixture release gates">
      <div className="visual-head"><GitBranch size={15}/> RELEASE PIPELINE <span>Saved gates</span></div>
      {versionList.map((version,index)=>{
        const info=versionInfo[version],Icon=stepIcon[version];
        return <div className={"pipeline-step "+info.tone} key={version} style={{"--step":index} as React.CSSProperties}>
          <span className="pipeline-icon"><Icon size={19}/></span>
          <div><strong>{version.toUpperCase()} <span>{info.label}</span></strong><small>{data.gates[version].checks.filter(check=>check.status==="PASS").length} of {data.gates[version].checks.length} required contracts passing</small></div>
          <Badge status={data.gates[version].decision}/>
        </div>;
      })}
    </div>
  </section>;
}
function ArtifactComparison({data}:{data:Data}){
  const baseline=data.versions.v1;
  const changed=data.versions.v2;
  if(!baseline||!changed)return null;
  const fields=[
    {label:"Published network definition",Icon:FileCode2,baseline:baseline.network_digest,candidate:changed.network_digest},
    {label:"Complete provider artifact",Icon:Hash,baseline:baseline.artifact_digest,candidate:changed.artifact_digest}
  ];
  return <section className="panel artifact-comparison"><div className="panel-head"><div><h2>What changed between v1 and v2?</h2><p>Recorded SHA-256 digests from the registered public artifacts.</p></div><span className="tag cyan"><FileCode2 size={14}/> Artifact comparison</span></div>
    {fields.map(({label,Icon,baseline,candidate})=><div className="artifact-diff-row" key={label}><div><Icon size={20}/><strong>{label}</strong></div><code title={baseline}>{short(baseline)}</code><ArrowRight size={15}/><code title={candidate}>{short(candidate)}</code><span className={"comparison-state "+(baseline===candidate?"green":"red")}>{baseline===candidate?<CheckCircle2 size={16}/>:<GitCompareArrows size={16}/>} {baseline===candidate?"Identical":"Changed"}</span></div>)}
    {baseline.network_digest===changed.network_digest&&baseline.artifact_digest!==changed.artifact_digest&&<div className="info-box"><ShieldAlert size={17}/> The network definition has identical bytes while the provider bundle differs. The behavioral run determines whether the changed bundle still meets consumer contracts.</div>}
  </section>;
}
export function StageCards({stages,active,onSelect}:{stages:Rehearsal;active:Candidate;onSelect:(candidate:Candidate)=>void}){
  return <div className="stage-grid">
    {versionList.map((version,index)=>{
      const stage=stages[version],info=versionInfo[version],Icon=stepIcon[version];
      const quote=scenarioCell(stage.result?.records.find(r=>r.context.contractId==="procurement-budget"));
      const count=stage.result?.gate.checks.filter(c=>c.status==="PASS").length;
      const status=stage.status==="complete"?stage.result?.gate.decision??"INCONCLUSIVE":stage.status==="running"?"RUNNING":stage.status==="error"?"ERROR":"PENDING";
      return <article className={"stage-card "+info.tone+" "+(active===version?"stage-selected":"")+" "+(stage.status==="running"?"stage-running":"")} key={version} style={{"--step":index} as React.CSSProperties}>
        <div className="stage-top"><div className="stage-symbol"><Icon size={24}/></div><span className="stage-index">0{index+1} / {version.toUpperCase()}</span></div>
        <h3>{info.label}</h3><p>{info.description}</p>
        <div className="stage-result">
          <Badge status={status}/>
          {stage.status==="running"?<span className="stage-state"><LoaderCircle size={14} className="spin"/> Waiting for API evidence</span>:stage.status==="complete"?<span className="stage-state"><Check size={14}/> Job {short(stage.result?.jobId)}</span>:stage.error?<span className="stage-state error-text">{stage.error}</span>:<span className="stage-state"><Circle size={12}/> Awaiting execution</span>}
        </div>
        <div className="stage-quote"><small>Reported quote</small><strong>{money(quote?.output.totalMinor)}</strong><span>{quote?.output.decision??"Awaiting evidence"}</span></div>
        <div className="stage-progress"><div><span>Required contracts</span><strong>{stage.result?count+" / "+stage.result.gate.checks.length:"—"}</strong></div><div className="track"><i style={{width:stage.result?.gate.checks.length?((count??0)/stage.result.gate.checks.length*100)+"%":"0%"}}/></div></div>
        {stage.result&&<div className="mini-checks">{stage.result.gate.checks.map(c=><div key={c.contractId}><span>{contractTitles[c.contractId]??c.contractId}</span>{c.status==="PASS"?<CheckCircle2 size={16} className="green"/>:c.status==="FAIL"?<XCircle size={16} className="red"/>:<Circle size={16} className="muted"/>}</div>)}</div>}
        <button className="stage-link" onClick={()=>onSelect(version)}>Inspect {version} <ArrowRight size={15}/></button>
      </article>;
    })}
  </div>;
}
export function RehearsalPage({data,stages,active,busy,onRunAll,onRunStage,onSelect,onReset}:{data:Data;stages:Rehearsal;active:Candidate;busy:boolean;onRunAll:()=>void;onRunStage:(candidate:Candidate)=>void;onSelect:(candidate:Candidate)=>void;onReset:()=>void}){
  const completed=versionList.filter(v=>stages[v].status==="complete").length;
  const next=versionList.find(v=>stages[v].status!=="complete");
  const all=completed===versionList.length;
  const results=versionList.flatMap(v=>stages[v].result?[stages[v].result!]:[]);
  const outcomeMatches=all&&results.every(r=>r.gate.decision===(r.candidate==="v2"?"BLOCKED":"ELIGIBLE"));
  return <div className="rehearsal reveal">
    <section className="rehearsal-banner panel">
      <div className="rehearsal-intro"><span className="tag purple"><GitCompareArrows size={14}/> Synthetic scenario · fixture policy</span><h2>From healthy baseline to verified repair.</h2><p>Run the three immutable supplier versions through the control plane. Each step persists new contract evidence and returns the actual release decision.</p></div>
      <div className="rehearsal-controls"><button className="primary" onClick={onRunAll} disabled={busy}><Play size={16} fill="currentColor"/> {busy?"Running rehearsal…":"Run full demo"}</button><button className="secondary" onClick={()=>next&&onRunStage(next)} disabled={busy||!next}><ChevronRight size={16}/> {next?"Run "+next:"All stages run"}</button><button className="icon-button" onClick={onReset} disabled={busy} aria-label="Reset rehearsal" title="Clear rehearsal display"><RotateCcw size={17}/></button></div>
      <div className="rehearsal-progress" aria-live="polite"><span>{completed} of 3 stages persisted</span><div className="track"><i style={{width:completed/3*100+"%"}}/></div><strong>{Math.round(completed/3*100)}%</strong></div>
    </section>
    <StageCards stages={stages} active={active} onSelect={onSelect}/>
    {all&&<section className={"completion panel "+(outcomeMatches?"success":"attention")} role="status"><div className="completion-icon">{outcomeMatches?<CheckCircle2 size={28}/>:<ShieldAlert size={28}/>}</div><div><h2>{outcomeMatches?"Rehearsal complete · regression caught, repair eligible":"Rehearsal complete · review the actual gate decisions"}</h2><p>{results.reduce((n,r)=>n+r.records.length,0)} contract records captured · {results.reduce((n,r)=>n+r.records.reduce((c,v)=>c+v.report.cells.length,0),0)} fixture cells · {dateLabel(results[2]?.records[0]?.checkedAt??"")}</p></div><button className="secondary" disabled={!results.every(r=>r.records.length===r.gate.checks.length)} onClick={()=>downloadJson("relayproof-release-rehearsal.json",{mode:"fixture",exportedAt:new Date().toISOString(),stages:results})}><Download size={16}/> Export rehearsal</button></section>}
    <ArtifactComparison data={data}/><section className="panel methodology"><div><h2>What is being proven?</h2><p>The budget invariant is independent of the supplier's reported number. A version can preserve its interface while returning a different decision.</p></div><div><span className="method-icon mint"><GitBranch size={20}/></span><strong>Impact selection</strong><small>Only affected consumers are required by this release context.</small></div><div><span className="method-icon coral"><GitCompareArrows size={20}/></span><strong>Behavioral assertions</strong><small>Compare baseline and candidate under equivalent wording.</small></div><div><span className="method-icon violet"><ShieldCheck size={20}/></span><strong>Fail-closed gate</strong><small>Exact revision, artifact and evidence freshness determine eligibility.</small></div></section>
  </div>;
}

