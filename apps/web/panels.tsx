import {useState} from "react";
import {ArrowDownRight, ArrowRight, Box, CheckCircle2, ChevronRight, Circle, FileCheck2, GitBranch, Globe2, Hash, Search, ShieldCheck, TriangleAlert, XCircle} from "lucide-react";
import type {Candidate,Verification,Cell} from "../../packages/core";
import {demoScenarios} from "../../packages/core/scenarios";
import {Badge,cellAssertions,contractTitles,dateLabel,money,names,scenarioCell,short,statusClass,title,verdictFor,versionInfo,versionList,type Data} from "./ui";

export function CompatibilityMatrix({data,onSelect}:{data:Data;onSelect:(candidate:Candidate,contractId:string)=>void}){
  return <div className="table-scroll"><table className="matrix-table"><thead><tr><th>Consumer contract</th>{versionList.map(v=><th key={v}><span className={"version-label "+versionInfo[v].tone}>{v}</span><small>{versionInfo[v].label}</small></th>)}</tr></thead>
    <tbody>{data.contracts.map(contract=><tr key={contract.id}><td><strong>{contractTitles[contract.id]?? contract.id}</strong><small>{contract.providerCapability} · r{contract.revision}</small></td>
      {versionList.map(v=>{const check=data.gates[v]?.checks.find(x=>x.contractId===contract.id);return <td key={v}><button className="matrix-cell" onClick={()=>onSelect(v,contract.id)} title={"Inspect "+v+" "+contract.id}><Badge status={check?.status??"NOT_TESTED"}/><ChevronRight size={13}/></button></td>;})}
    </tr>)}</tbody></table></div>;
}
export function DependencyMap({data,candidate,onContract,expanded=false}:{data:Data;candidate:Candidate;onContract:(id:string)=>void;expanded?:boolean}){
  const providers=[...new Set(data.graph.map(edge=>edge.provider))];
  return <section className={"panel dependency-panel "+(expanded?"expanded":"")}>
    <div className="panel-head"><div><h2>Dependency impact</h2><p>Reverse traversal · {data.impact.uncertain?"Conservative fallback":"Declared graph"}</p></div><span className="tag purple">{data.impact.affected.length} impacted</span></div>
    <div className="network-map">
      <div className="graph-labels"><span>PROVIDERS</span><span>CONSUMER CONTRACTS</span></div>
      {providers.map(provider=>{
        const edges=data.graph.filter(edge=>edge.provider===provider);
        const version=provider==="supplier"?candidate:"logistics";
        const affected=edges.some(edge=>data.impact.affected.some(id=>data.contracts.find(c=>c.id===id)?.consumer===edge.consumer));
        return <div className={"network-group "+(affected?"network-affected":"network-unrelated")} key={provider}>
          <div className={"network-provider "+(provider==="supplier"?"provider-changed":"provider-neutral")}><span className="node-icon"><Box size={19}/></span><div><strong>{names[provider]??title(provider)}</strong><small>{provider==="supplier"?candidate.toUpperCase()+" · selected provider":"Independent peer"}</small>{expanded&&<small className="mono">{short(data.versions[version]?.artifact_digest)}</small>}</div></div>
          <div className="branch-rail" aria-hidden="true">{edges.map(edge=><div className="branch" key={edge.consumer}><ArrowRight size={14}/></div>)}</div>
          <div className="network-consumers">{edges.map(edge=>{
            const contract=data.contracts.find(c=>c.consumer===edge.consumer);
            const impacted=contract&&data.impact.affected.includes(contract.id);
            const check=data.gates[candidate]?.checks.find(c=>c.contractId===contract?.id);
            return <button onClick={()=>contract&&onContract(contract.id)} aria-label={edge.consumer+" "+edge.capability} className={"network-consumer "+(impacted?"consumer-affected":"consumer-neutral")} key={edge.consumer}><span className="node-icon"><GitBranch size={17}/></span><div><strong>{title(edge.consumer)}</strong><small>{edge.capability}</small>{expanded&&<small>{edge.provenance} dependency</small>}</div><span className={"node-status "+statusClass(check?.status??"NOT_TESTED")} title={check?.status??"Not selected"}>{check?.status==="PASS"?<CheckCircle2 size={17}/>:check?.status==="FAIL"?<XCircle size={17}/>:<Circle size={15}/>}</span></button>;
          })}</div>
        </div>;
      })}
      <div className="graph-foot"><span><i className="legend affected-dot"/> Impacted</span><span><i className="legend"/> Unrelated</span><span className="mono">graph {short(data.impact.graphDigest)}</span></div>
    </div>
    {expanded&&<div className="path-list"><h3>Impact paths</h3>{data.impact.affected.map(id=><div className="impact-path" key={id}><span>{contractTitles[id]??id}</span><ArrowDownRight size={16}/><code>{(data.impact.paths[data.contracts.find(c=>c.id===id)?.consumer??""]??[]).join(" → ")||"Conservative selection"}</code></div>)}</div>}
  </section>;
}
export function RegressionPanel({record,status,onEvidence}:{record:Verification|undefined;status:string;onEvidence:()=>void}){
  const scenario=demoScenarios.find(s=>s.id==="budget-over")!;
  const cell=scenarioCell(record);
  const input=cell?.input??scenario.input;
  const expected=record?.report.assertions.find(a=>a.type==="sumEquals"&&a.scenarioId===scenario.id&&a.cell.startsWith("candidate"));
  const expectedDecision=record?.report.assertions.find(a=>a.type==="expectedDecision"&&a.scenarioId===scenario.id&&a.cell.startsWith("candidate"));
  const total=typeof expected?.expected==="number"?expected.expected:(input.equipmentMinor??0)+(input.mandatoryFeeMinor??0);
  const actual=cell?.output.totalMinor;
  const budget=input.budgetMinor??0;
  const scale=Math.max(total,actual??0,budget,1);
  const delta=typeof actual==="number"?actual-total:undefined;
  const failing=record?.report.assertions.find(a=>a.verdict==="FAIL"&&a.scenarioId==="budget-over"&&a.cell.startsWith("candidate"));
  return <section className="panel regression-panel">
    <div className="panel-head"><div><h2>Behavioral regression</h2><p>Procurement budget · mandatory-fee control</p></div><Badge status={status}/></div>
    <div className="compare-quotes">
      <div className="quote expected"><div className="quote-marker"><ShieldCheck size={15}/> Expected</div><strong>{money(total).replace(/\.00$/,"")}</strong><span>{String(expectedDecision?.expected??(total<=budget?"APPROVE":"REJECT"))}</span></div>
      <div className="quote-vs"><ArrowRight size={18}/></div>
      <div className={"quote observed "+(delta!==undefined&&delta!==0?"quote-fault":"quote-match")}><div className="quote-marker"><Box size={15}/> Observed fixture</div><strong>{money(actual)}</strong><span>{cell?.output.decision??"Awaiting execution"}</span></div>
    </div>
    <div className="budget-chart">
      <div className="budget-row"><span>Expected quote</span><strong>{money(total)}</strong><div className="budget-track"><i className="expected-fill" style={{width:total/scale*100+"%"}}/><b style={{left:budget/scale*100+"%"}}/></div></div>
      <div className="budget-row"><span>Reported quote</span><strong className={delta?"red":""}>{money(actual)}</strong><div className="budget-track"><i className={delta?"fault-fill":"match-fill"} style={{width:(actual??0)/scale*100+"%"}}/><b style={{left:budget/scale*100+"%"}}/></div></div>
      <div className="budget-legend"><span><i/> Budget {money(budget)}</span>{delta!==undefined&&<strong className={delta?"red":"green"}>{delta===0?"No amount difference":(delta<0?"−":"+")+money(Math.abs(delta))+" variance"}</strong>}</div>
    </div>
    {failing?<div className="failure-box"><XCircle size={17}/><div><strong>{title(failing.id)}</strong><small>Expected {JSON.stringify(failing.expected)} · observed {JSON.stringify(failing.observed)}</small></div></div>:<div className="info-box">{cell?"The reported output is compared with the independent contract oracle.":"Run the selected version to generate observations."}</div>}
    <button className="text-button" onClick={onEvidence}>Inspect evidence <ArrowRight size={15}/></button>
  </section>;
}
export function FourCellPanel({record,onEvidence}:{record:Verification|undefined;onEvidence:()=>void}){
  const scenarioIds=[...new Set(record?.report.cells.map(cell=>cell.scenarioId)??[])];
  const [chosen,setChosen]=useState("");
  const selected=scenarioIds.includes(chosen)?chosen:scenarioIds[0];
  function renderCell(role:"baseline"|"candidate",wording:"base"|"equivalent"){
    const cell=record?.report.cells.find(c=>c.scenarioId===selected&&c.role===role&&c.wording===wording);
    const assertions=record&&cell?cellAssertions(record,cell):[];
    const status=cell?verdictFor(assertions):"NOT_TESTED";
    return <div className={"differential-cell "+statusClass(status)}><div className="diff-cell-head"><span className="version-label">{cell?.version??"—"}</span><Badge status={status}/></div><strong>{cell?.output.decision??"Awaiting evidence"}</strong>{cell?.output.totalMinor!==undefined&&<span className="diff-amount">{money(cell.output.totalMinor)}</span>}<small>{assertions.length?assertions.filter(a=>a.verdict==="PASS").length+" / "+assertions.length+" assertions passing":"No observations"}</small><details><summary>Prompt and receipts</summary><p>{cell?.prompt??"No prompt recorded."}</p><pre className="code">{JSON.stringify(cell?.trace??[],null,2)}</pre></details></div>;
  }
  return <section className="panel four-cell">
    <div className="panel-head"><div><h2>Four-cell differential test</h2><p>Compare both versions using two equivalent wordings.</p></div>{record&&<Badge status={record.verdict}/>}</div>
    {record?<><label className="select-label">Scenario<select aria-label="Scenario" value={selected??""} onChange={e=>setChosen(e.target.value)}>{scenarioIds.map(id=><option key={id} value={id}>{title(id)}</option>)}</select></label>
      <div className="differential-grid"><div/><div className="diff-label">Base wording</div><div className="diff-label">Equivalent wording</div><div className="diff-label row-label">Baseline <small>v1</small></div>{renderCell("baseline","base")}{renderCell("baseline","equivalent")}<div className="diff-label row-label">Candidate <small>{record.context.candidate}</small></div>{renderCell("candidate","base")}{renderCell("candidate","equivalent")}</div>
      <div className="panel-actions"><button className="text-button" onClick={onEvidence}>Inspect complete report <ArrowRight size={15}/></button><span className="muted">Verified {dateLabel(record.checkedAt)}</span></div>
    </>:<div className="empty"><GitBranch size={26}/><strong>No exact-context verification yet</strong><p>Execute a fixture verification to populate the four cells.</p></div>}
  </section>;
}
export function AssertionsTable({record}:{record:Verification}){
  const [filter,setFilter]=useState("ALL");
  const [search,setSearch]=useState("");
  const assertions=record.report.assertions;
  const matches=assertions.filter(a=>(filter==="ALL"||a.verdict===filter)&&[a.id,a.scenarioId,a.cell,JSON.stringify(a.observed)].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <>
    <div className="filter-bar"><div className="filter-tabs">{["ALL","FAIL","INCONCLUSIVE","PASS"].map(v=><button className={v===filter?"chosen":""} aria-pressed={v===filter} key={v} onClick={()=>setFilter(v)}>{v==="ALL"?"All":title(v.toLowerCase())} <span>{v==="ALL"?assertions.length:assertions.filter(a=>a.verdict===v).length}</span></button>)}</div><label className="search"><Search size={16}/><input aria-label="Search assertions" placeholder="Search assertions" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
    <div className="table-scroll"><table className="assertion-table"><thead><tr><th>Assertion</th><th>Scenario / cell</th><th>Expected</th><th>Observed</th><th>Verdict</th></tr></thead><tbody>{matches.map((a,i)=><tr key={i} className={a.verdict==="FAIL"?"row-fail":""}><td><strong>{a.id}</strong></td><td>{a.scenarioId}<small>{a.cell}</small></td><td className="mono">{JSON.stringify(a.expected)}</td><td className="mono">{JSON.stringify(a.observed)}</td><td><Badge status={a.verdict}/></td></tr>)}</tbody></table></div>
    {!matches.length&&<div className="empty">No assertions match this filter.</div>}
  </>;
}
export function EvidenceChain({record}:{record:Verification}){
  const entries=[{Icon:Hash,label:"Context digest",value:record.contextDigest},{Icon:FileCheck2,label:"Contract revision",value:record.context.contractDigest},{Icon:Globe2,label:"Supplier artifact",value:record.context.dependencyVector.supplier??"Unknown"},{Icon:ShieldCheck,label:"Evidence record",value:record.id}];
  return <div className="evidence-chain">{entries.map(({Icon,label,value})=><div key={label}><Icon size={17}/><div><small>{label}</small><strong className="mono" title={value}>{short(value)}</strong></div></div>)}</div>;
}
export function TraceReceipt({cell}:{cell:Cell}){
  return <details className="trace-item"><summary><span>{title(cell.scenarioId)}</span><span className="muted">{cell.role} · {cell.version} · {cell.wording}</span><span>{cell.trace.length} receipt{cell.trace.length===1?"":"s"}</span></summary><pre className="code">{JSON.stringify({input:cell.input,output:cell.output,trace:cell.trace},null,2)}</pre></details>;
}
export function FreshnessNote({record}:{record:Verification}){
  return <div className="freshness"><span><CheckCircle2 size={15}/> {record.provenance}</span><span><TriangleAlert size={15}/> Expires {dateLabel(record.expiresAt)}</span></div>;
}
