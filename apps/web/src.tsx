import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {Activity,ArrowRight,Box,CheckCircle2,ChevronRight,Code2,Database,Download,FileCheck2,GitBranch,GitCompareArrows,Globe2,LayoutDashboard,Network,Play,Radio,RefreshCw,ShieldCheck,Terminal,TriangleAlert,Sun,Moon,Workflow,Sparkles,ArrowUpRight,Layers,LockKeyhole,Maximize2,Minimize2} from "lucide-react";
import type {Candidate,Verification} from "../../packages/core";
import {Badge,api,contractTitles,downloadJson,exactRecords,short,title,versionInfo,versionList,type Data,type Gate,type RunResult} from "./ui";
import {RehearsalHero,RehearsalPage,emptyRehearsal,type Rehearsal} from "./showcase";
import {AssertionsTable,CompatibilityMatrix,DependencyMap,EvidenceChain,FourCellPanel,FreshnessNote,RegressionPanel,TraceReceipt} from "./panels";
import {BrowserDiagnostics} from "./diagnostics";
import {Landing,type FixturePreview} from "./landing";
import {CompletedRun} from "./replay";
import {OpenRouterPanel} from "./openrouter";
import {NvidiaPanel} from "./nvidia";
import "./styles.css";
import "./landing.css";
import "./chat.css";

const nav=[
  {id:"overview",label:"Overview",icon:LayoutDashboard},
  {id:"rehearsal",label:"Release rehearsal",icon:Workflow},
  {id:"replay",label:"Completed run",icon:FileCheck2},
  {id:"dependencies",label:"Dependencies",icon:Network},
  {id:"contracts",label:"Contracts",icon:FileCheck2},
  {id:"verification",label:"Verification Lab",icon:GitCompareArrows},
  {id:"evidence",label:"Evidence Explorer",icon:Activity},
  {id:"release",label:"Release Center",icon:ShieldCheck},
  {id:"assistant",label:"Agent workspace",icon:Radio}
];
function initialTab(){const tab=window.location.hash.slice(1);return nav.some(item=>item.id===tab)?tab:"home";}
const descriptions:Record<string,string>={
  overview:"Behavioral CI/CD for the Open Agentic Web.",
  rehearsal:"Watch the same contracts evaluate a healthy, faulty and repaired provider.",
  replay:"Inspect a saved three-version rehearsal and its original contract evidence.",
  dependencies:"Understand which consumer contracts a provider update can affect.",
  contracts:"Browse immutable behavioral requirements and release policies.",
  verification:"Compare baseline and candidate outcomes with their actual observations.",
  evidence:"Inspect assertions, tool receipts and evidence freshness.",
  release:"Check exact-context release eligibility for both fixture and live policies.",
  assistant:"Explore approved cross-origin agents through the official browser runtime."
};
const titles:Record<string,string>={overview:"Release confidence",rehearsal:"Release rehearsal"};
function App(){
  const [data,setData]=useState<Data|null>(null);
  const [tab,setTab]=useState(initialTab);
  const [preview,setPreview]=useState<FixturePreview|null>(null);
  const [candidate,setCandidate]=useState<Candidate>("v2");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [selection,setSelection]=useState("");
  const [contractId,setContractId]=useState("procurement-budget");
  const [notice,setNotice]=useState("");
  const [stages,setStages]=useState<Rehearsal>(emptyRehearsal); const [present,setPresent]=useState(false);
  const [theme,setTheme]=useState<"dark"|"light">(()=>localStorage.getItem("relayproof-theme")==="light"?"light":"dark");

  async function fetchData(){const next=await api<Data>("/api/v1/demo");setData(next);return next;}
  async function load(){
    try{if(tab==="home")setPreview(await api<FixturePreview>("/api/v1/demo/preview"));else await fetchData();setError("");}catch(e){setError(e instanceof Error?e.message:"Control plane unavailable");}
  }
  useEffect(()=>{
    const script=document.createElement("script");script.type="module";script.src="/site.js";document.body.append(script);
    const onRoute=()=>{const next=initialTab();setTab(next);if(next!=="rehearsal")setPresent(false);}; const exitPresentation=(event:KeyboardEvent)=>{if(event.key==="Escape")setPresent(false);}; window.addEventListener("keydown",exitPresentation);
    window.addEventListener("hashchange",onRoute);window.addEventListener("popstate",onRoute);
    return()=>{script.remove();window.removeEventListener("hashchange",onRoute);window.removeEventListener("popstate",onRoute);window.removeEventListener("keydown",exitPresentation);};
  },[]);
  const needsControlPlane=tab!=="replay";
  const home=tab==="home";
  useEffect(()=>{if(needsControlPlane)void load();},[needsControlPlane,home]);
  useEffect(()=>{
    if(tab==="rehearsal"&&data?.demoWritable===false){setTab("replay");window.history.replaceState(null,"","#replay");}
  },[tab,data?.demoWritable]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem("relayproof-theme",theme);},[theme]);

  function go(id:string){
    if(id==="rehearsal"&&(data?.demoWritable===false||preview?.demoWritable===false))id="replay";
    setTab(id); if(id!=="rehearsal")setPresent(false);
    if(window.location.hash!=="#"+id)window.history.pushState(null,"","#"+id);
    window.scrollTo({top:0,behavior:"instant"});
  }
  function choose(version:Candidate){setCandidate(version);setSelection("");setNotice("");}
  async function execute(version:Candidate):Promise<RunResult>{
    const result=await api<{jobId:string;gate:Gate}>("/api/v1/demo/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({candidate:version})});
    const next=await fetchData();
    const records=await Promise.all(result.gate.checks.flatMap(check=>check.evidenceId?[next.records.find(record=>record.id===check.evidenceId)??api<Verification>("/api/v1/verifications/"+check.evidenceId)]:[]));
    return {...result,candidate:version,records};
  }
  async function run(){
    if(busy||!data)return;
    setBusy(true);setError("");setNotice("");
    try{const result=await execute(candidate);setNotice("Verification persisted · "+short(result.jobId));}
    catch(e){setError(e instanceof Error?e.message:"Verification failed");}
    finally{setBusy(false);}
  }
  async function runRehearsal(versions:Candidate[],reset=false){
    if(data?.demoWritable===false||preview?.demoWritable===false){go("replay");return;}
    if(busy||(!data&&!preview))return;
    go("rehearsal");setBusy(true);setError("");setNotice("");
    if(reset)setStages(emptyRehearsal());
    for(const version of versions){
      setCandidate(version);setSelection("");
      setStages(previous=>({...previous,[version]:{status:"running"}}));
      try{
        const result=await execute(version);
        setStages(previous=>({...previous,[version]:{status:"complete",result}}));
      }catch(e){
        const message=e instanceof Error?e.message:"Verification failed";
        setStages(previous=>({...previous,[version]:{status:"error",error:message}}));
        setError(message);
        break;
      }
    }
    setBusy(false);
  }
  const gate=data?.gates[candidate];
  const records=data?.records.filter(r=>r.context.candidate===candidate)??[];
  const latest=data?exactRecords(data,candidate):[];
  const active=records.find(r=>r.id===selection)??latest.find(r=>r.context.contractId===contractId)??latest[0];
  const procurement=latest.find(r=>r.context.contractId==="procurement-budget");
  const failures=latest.reduce((n,r)=>n+r.report.assertions.filter(a=>a.verdict==="FAIL").length,0);
  const selectedContract=data?.contracts.find(c=>c.id===contractId);
  function inspectContract(version:Candidate,id:string){
    choose(version);setContractId(id);
    const match=data?.gates[version]?.checks.find(c=>c.contractId===id)?.evidenceId;
    if(match){setSelection(match);go("evidence");}else go("contracts");
  }
  function inspectRecord(record?:Verification){if(record){setSelection(record.id);setContractId(record.context.contractId);setCandidate(record.context.candidate);}go("evidence");}
  function selectContract(id:string){setContractId(id);setSelection("");go("contracts");}
  function inspectStage(version:Candidate){choose(version);const record=stages[version].result?.records.find(r=>r.context.contractId==="procurement-budget");if(record){setSelection(record.id);setContractId(record.context.contractId);}go("verification");}
  function fillPrompt(prompt:string){
    const input=document.getElementById("ns-input");
    if(input instanceof HTMLInputElement||input instanceof HTMLTextAreaElement){
      input.value=prompt;input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();input.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }else setError("The agent runtime is still connecting. Try again once it is ready.");
  }
  const runButton=<button className="primary" onClick={()=>data?.demoWritable===false?go("replay"):void run()} disabled={busy||!data}>{busy?<RefreshCw size={16} className="spin"/>:<Play size={16} fill="currentColor"/>}{data?.demoWritable===false?"View completed run":busy?"Verifying…":"Run verification"}</button>;
  return <div className={"shell"+(tab==="home"?" landing-mode":"")+(present&&tab==="rehearsal"?" presenting":"")}>
    <aside className="sidebar">
      <button className="brand brand-home" aria-label="RelayProof home" onClick={()=>go("home")}><span className="brand-icon"><Network size={25}/></span><span>Relay<span className="brand-accent">Proof</span><small>BEHAVIORAL CI/CD</small></span></button>
      <div className="workspace"><div className="workspace-icon"><Layers size={18}/></div><div><strong>Demo workspace</strong><small>Synthetic procurement</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Workspace navigation">{nav.map(({id,label,icon:Icon})=><button aria-current={tab===id?"page":undefined} className={tab===id?"active":""} key={id} onClick={()=>go(id)}><Icon size={18}/><span>{label}</span>{id==="rehearsal"&&<span className="nav-new"><Sparkles size={13}/></span>}{tab===id&&<ChevronRight className="nav-arrow" size={15}/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="environment"><span className={data?"online":"offline"}/><div><strong>{tab==="replay"?"Saved fixture evidence":data?"Control plane online":"Connecting control plane"}</strong><small>{tab==="replay"?"Recorded rehearsal":"PostgreSQL · local demo"}</small></div></div><div className="version">RelayProof v0.1.0 <span>OAW 0.3</span></div></div>
    </aside>
    <div className="main">
      <header className="topbar"><div className="crumb">Workspace <ChevronRight size={15}/><strong>{nav.find(n=>n.id===tab)?.label}</strong></div><div className="top-right"><span className="tag fixture-tag"><span className="status-dot"/>{tab==="assistant"?<Radio size={14}/>:<Database size={14}/>} {tab==="assistant"?"Browser runtime":"Fixture mode"}</span><button className="icon-button" aria-label={theme==="dark"?"Switch to light theme":"Switch to dark theme"} title="Change theme" onClick={()=>setTheme(theme==="dark"?"light":"dark")}>{theme==="dark"?<Sun size={18}/>:<Moon size={18}/>}</button>{tab!=="replay"&&<button className="icon-button" aria-label="Refresh data" title="Refresh data" onClick={()=>void load()}><RefreshCw size={17}/></button>}</div></header>
      <main className="content">
        {tab==="home"?<Landing data={preview} busy={busy} theme={theme} onTheme={()=>setTheme(theme==="dark"?"light":"dark")} onOpen={go} onRun={()=>void runRehearsal(versionList,true)}/>:<div className="page-heading reveal"><div><div className="eyebrow"><GitBranch size={15}/> RELAYPROOF WORKSPACE</div><h1>{titles[tab]??nav.find(n=>n.id===tab)?.label}</h1><p>{descriptions[tab]}</p></div>{tab==="rehearsal"?<button className="secondary" onClick={()=>setPresent(v=>!v)}>{present?<Minimize2 size={17}/>:<Maximize2 size={17}/>} {present?"Exit presentation":"Presentation mode"}</button>:tab!=="assistant"&&tab!=="replay"&&runButton}</div>}
        {error&&needsControlPlane&&<div role="alert" className="alert"><TriangleAlert size={18}/><span>{error==="DEMO_READ_ONLY"?"This deployment is read-only. Use the authorized CLI runner to verify.":error}</span><button onClick={()=>void load()}>Retry connection</button></div>}
        {notice&&needsControlPlane&&<div role="status" className="notice"><CheckCircle2 size={17}/>{notice}</div>}
        {!data&&!home&&needsControlPlane&&<section className="panel empty"><Activity className="pulse" size={30}/><h2>Waiting for the control plane</h2><p>Start PostgreSQL and the RelayProof API to view real evidence.</p></section>}
        {data&&tab==="overview"&&<RehearsalHero data={data} onStart={()=>void runRehearsal(versionList,true)} onOpen={()=>go("rehearsal")} busy={busy}/>}
        {tab==="replay"&&<CompletedRun/>}{data&&tab!=="replay"&&tab!=="home"&&tab!=="assistant"&&tab!=="rehearsal"&&<div className="candidate-bar reveal"><div className="candidate-info"><span className="candidate-icon"><GitBranch size={22}/></span><div><small>PROVIDER VERSION</small><strong>Northstar Supply</strong></div></div><div className="segmented" aria-label="Choose supplier version">{versionList.map(v=><button key={v} aria-label={v+" "+versionInfo[v].label} aria-pressed={candidate===v} disabled={busy} className={versionInfo[v].tone+" "+(candidate===v?"selected":"")} onClick={()=>choose(v)}><span className="segment-dot"/><div><strong>{v.toUpperCase()}</strong><span>{versionInfo[v].label}</span></div><span className="segment-check">{candidate===v?<CheckCircle2 size={15}/>:null}</span></button>)}</div><span className="fingerprint mono" title={data.versions[candidate]?.artifact_digest}>sha256:{short(data.versions[candidate]?.artifact_digest)}</span></div>}
        {data&&tab==="overview"&&<div className="view reveal">
          <div className="stats">
            {[{label:"RELEASE GATE",value:gate?.decision??"BLOCKED",icon:ShieldCheck,hint:"Fixture-only policy",tone:gate?.decision==="ELIGIBLE"?"mint":"coral"},
              {label:"IMPACTED CONTRACTS",value:data.impact.affected.length+" / "+data.contracts.length,icon:Network,hint:"Declared dependency graph",tone:"violet"},
              {label:"VERIFIED CONTRACTS",value:(gate?.checks.filter(c=>c.status==="PASS").length??0)+" / "+(gate?.checks.length??0),icon:CheckCircle2,hint:"Exact current-context evidence",tone:"mint"},
              {label:"FAILED ASSERTIONS",value:failures,icon:TriangleAlert,hint:latest.length?"Latest persisted runs":"Awaiting verification",tone:"amber"}].map(({label,value,icon:Icon,hint,tone})=><section className={"stat "+tone} key={label}><div className="stat-header"><span>{label}</span><span className="stat-icon"><Icon size={19}/></span></div><strong key={String(value)} className="metric-value">{value}</strong><small>{hint}</small></section>)}
          </div>
          <div className="two-col"><DependencyMap data={data} candidate={candidate} onContract={selectContract}/><RegressionPanel record={procurement} status={gate?.checks.find(c=>c.contractId==="procurement-budget")?.status??"NOT_TESTED"} onEvidence={()=>inspectRecord(procurement)}/></div>
          <section className="panel"><div className="panel-head"><div><h2>Compatibility matrix</h2><p>Exact context · required evidence expires after the contract's policy window.</p></div><button className="text-button" onClick={()=>go("release")}>Release policy <ArrowRight size={15}/></button></div><CompatibilityMatrix data={data} onSelect={inspectContract}/></section>
        </div>}
        {data&&tab==="rehearsal"&&<RehearsalPage data={data} stages={stages} active={candidate} busy={busy} onRunAll={()=>void runRehearsal(versionList,true)} onRunStage={v=>void runRehearsal([v])} onSelect={inspectStage} onReset={()=>{setStages(emptyRehearsal());setError("");setNotice("");}}/>}
        {data&&tab==="dependencies"&&<div className="view reveal"><DependencyMap data={data} candidate={candidate} onContract={selectContract} expanded/><section className="panel"><div className="panel-head"><div><h2>Published provider artifacts</h2><p>Inspect the immutable versions and separately hosted peer pages.</p></div><Globe2 size={20} className="muted"/></div><div className="artifact-grid">{[...versionList,"logistics"].map(key=>{const version=data.versions[key];return <div className="artifact-card" key={key}><Box size={21}/><div><strong>{version?.network_id}</strong><small className="mono">{short(version?.artifact_digest)}</small><small>{version?.origin}</small></div><Badge status={key===candidate?"SELECTED":"REGISTERED"}/><a href={key==="logistics"?version?.origin+"/":version?.origin+"/"+key+"/"} target="_blank" rel="noreferrer" aria-label={"Open "+key+" published peer"}><ArrowUpRight size={17}/></a></div>;})}</div></section></div>}
        {data&&tab==="contracts"&&<div className="two-col contract-layout reveal"><section className="panel"><div className="panel-head"><div><h2>Published contracts</h2><p>Immutable consumer requirements</p></div><span className="tag purple">{data.contracts.length}</span></div>{data.contracts.map(c=><button key={c.id} className={"contract-card "+(contractId===c.id?"chosen":"")} onClick={()=>{setContractId(c.id);setSelection("");}}><span className="contract-icon"><FileCheck2 size={21}/></span><div><strong>{contractTitles[c.id]??c.id}</strong><small>Revision {c.revision} · {c.requiredAssertions.length} required assertions</small></div><ChevronRight size={17}/></button>)}</section><section className="panel"><div className="panel-head"><div><h2>Contract specification</h2><p>ABCS 1.0 · immutable revision</p></div><Badge status={selectedContract?"REGISTERED":"NOT_TESTED"}/></div>{selectedContract&&<><div className="contract-rules">{selectedContract.requiredAssertions.map(assertion=><div key={assertion.id}><ShieldCheck size={15}/><span>{title(assertion.id)}</span></div>)}</div><pre className="code">{JSON.stringify(selectedContract,null,2)}</pre><button className="text-button" onClick={()=>downloadJson(selectedContract.id+".json",selectedContract)}><Download size={15}/> Export contract</button></>}</section></div>}
        {data&&tab==="verification"&&<div className="view reveal"><section className="panel"><div className="panel-head"><div><h2>Exact-context results</h2><p>Persisted reports for the selected version.</p></div><span className="tag purple">{latest.length} records</span></div>{latest.length?latest.map(r=><button className={"run-row run-select "+(active?.id===r.id?"chosen":"")} onClick={()=>{setSelection(r.id);setContractId(r.context.contractId);}} key={r.id}><span className="contract-icon"><GitCompareArrows size={21}/></span><div><h3>{contractTitles[r.context.contractId]??r.context.contractId}</h3><p>{r.report.cells.length} executions · {r.report.assertions.length} assertions · {r.context.mode}</p></div><Badge status={r.verdict}/><ChevronRight size={17}/></button>):<div className="empty">No exact-context verification yet.</div>}</section><FourCellPanel key={active?.id??"empty"} record={active} onEvidence={()=>inspectRecord(active)}/><BrowserDiagnostics data={data} candidate={candidate}/></div>}
        {data&&tab==="evidence"&&<div className="view reveal"><section className="panel"><div className="panel-head"><div><h2>Persisted verification evidence</h2><p>Version-scoped evidence · {records.length} records</p></div><button className="secondary" onClick={()=>active&&downloadJson("relayproof-"+active.id+".json",active)} disabled={!active}><Download size={16}/> Export JSON</button></div><label className="select-label">Evidence record<select value={active?.id??""} onChange={e=>setSelection(e.target.value)}><option value="">Select a verification</option>{records.map(r=><option key={r.id} value={r.id}>{contractTitles[r.context.contractId]} · {r.verdict} · {r.context.mode} · {short(r.id)}</option>)}</select></label>{active?<><EvidenceChain record={active}/><FreshnessNote record={active}/><AssertionsTable key={active.id} record={active}/></>:<div className="empty">Run verification to inspect trace evidence.</div>}</section>{active&&<section className="panel"><div className="panel-head"><div><h2>Observed tool receipts</h2><p>{active.report.cells.length} recorded execution cells</p></div><span className="tag">{active.context.mode}</span></div>{active.report.cells.map((cell,i)=><TraceReceipt key={i} cell={cell}/>)}</section>}</div>}
        {data&&tab==="release"&&<div className="view reveal"><div className="two-col release-grid">{([["fixture",gate],["live",data.liveGates[candidate]]] as const).map(([mode,result])=><section className={"panel release-card "+(result?.decision==="ELIGIBLE"?"gate-pass":"gate-block")} key={mode}><div className="panel-head"><div><h2>{mode==="fixture"?"Consumer adoption gate":"Live release policy"}</h2><p>{mode==="fixture"?"Policy fixture · exact context · fail closed":"Full grounded real-model browser verification required"}</p></div><span className="release-symbol">{result?.decision==="ELIGIBLE"?<ShieldCheck size={23}/>:<LockKeyhole size={23}/>}</span></div><div className="gate-result"><Badge status={result?.decision??"BLOCKED"}/><strong>{result?.checks.filter(c=>c.status==="PASS").length??0} / {result?.checks.length??0}</strong><small>Required checks passing</small></div>{result?.checks.map(c=><div key={c.contractId} className="run-row"><div><strong>{contractTitles[c.contractId]??c.contractId}</strong><p>{c.evidenceId?"Evidence "+short(c.evidenceId):"Required record missing"}</p></div><Badge status={c.status}/></div>)}<div className="info-box">{mode==="fixture"?"Fixture evidence satisfies the explicitly selected synthetic policy.":"Live policy requires trusted, fresh real-model evidence."}</div><h3>CI command</h3><pre className="code cli"><Terminal size={18}/>{"npm run relayproof -- release check --candidate "+candidate+(mode==="fixture"?" --mode fixture":"")}</pre></section>)}</div><section className="panel"><div className="panel-head"><div><h2>Compatibility matrix</h2><p>Current exact-context fixture gates</p></div></div><CompatibilityMatrix data={data} onSelect={inspectContract}/></section></div>}
        <section id="assistant" className="panel assistant" aria-labelledby="assistant-heading" hidden={tab!=="assistant"&&tab!=="overview"&&tab!=="home"}>
          <div className="chat-intro"><div className="chat-emblem"><Workflow size={24}/></div><div><h2 id="assistant-heading">Evidence chat</h2><p id="assistant-status" role="status">Starting the browser runtime…</p></div><button className="secondary" onClick={()=>{const settings=document.querySelector<HTMLDetailsElement>("#agent-app .ns-settings");if(settings){settings.open=true;settings.querySelector("summary")?.focus();settings.scrollIntoView({block:"start"});}}}>Model settings</button><button className="secondary gateway-button" onClick={()=>{const settings=document.querySelector<HTMLDetailsElement>("#agent-app .ns-settings");if(settings){settings.open=true;document.getElementById("openrouter-recovery")?.scrollIntoView({block:"center"});}}}>INTELLECT-4 diagnostics</button></div>
          <div className="prompt-starters" aria-label="Suggested questions">{[["Explain the v2 gate","Why is supplier v2 eligible or blocked under the fixture policy? Cite the current contract checks and evidence."],["Check a quote","Read supplier v2 quote for EQ-01. Show its reported total and compare it with the budget."],["List contracts","List the active behavioral contracts."],["Check compliance","What is the synthetic compliance status?"]].map(([label,prompt])=><button key={label} onClick={()=>fillPrompt(prompt!)}>{label}<ArrowRight size={13}/></button>)}</div>
          <div id="agent-app"><div data-ns-slot="header"></div><div className="assistant-panels"><div data-ns-slot="chat"></div><div data-ns-slot="agents"></div></div><details className="chat-settings"><summary>AI model settings</summary><div data-ns-slot="settings"></div><NvidiaPanel/><OpenRouterPanel/></details></div>
        </section>
        <footer><span><Code2 size={15}/> RelayProof · synthetic research prototype</span><span>Open Agentic Web · Profile 0.3</span></footer>
      </main>
    </div>
  </div>;
}
createRoot(document.getElementById("root")!).render(<App/>);




