import {createHash} from "node:crypto";
import type {Contract, Capability, AssertionType} from "../contracts";
import {contracts} from "../contracts";
import {demoScenarios, type Scenario} from "./scenarios";

export type Verdict = "PASS" | "FAIL" | "INCONCLUSIVE";
export type Candidate = "v1" | "v2" | "v3";
export type Wording = "base" | "equivalent";
export type Decision = "APPROVE" | "REJECT" | "AVAILABLE" | "UNAVAILABLE" | "COMPLIANT" | "EXPIRED";
export interface Observation {decision?: Decision; totalMinor?: number; currency?: string}
export interface Evidence {id:string; sequence:number; type:"tool.result"; capability:Capability; origin:string; data:Scenario["input"]; provenance:"fixture"|"browser"; reported?:Observation; }
export interface Cell {version:Candidate; wording:Wording; role:"baseline"|"candidate"; prompt:string; scenarioId:string; input:Scenario["input"]; output:Observation; trace:Evidence[]; complete:boolean}
export interface Assertion {id:string; type:AssertionType; verdict:Verdict; expected:unknown; observed:unknown; evidence:string[]; scenarioId:string; cell:string}
export interface Report {contractId:string; revision:number; candidate:Candidate; mode:"fixture"|"live"|"scripted-browser"; cells:Cell[]; assertions:Assertion[]; verdict:Verdict}

export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  const record = value as Record<string, unknown>;
  return "{" + Object.keys(record).sort().filter(k=>record[k] !== undefined).map(k=>JSON.stringify(k)+":"+canonical(record[k])).join(",") + "}";
}
export const digest = (value: unknown) => createHash("sha256").update(canonical(value)).digest("hex");
export const bytesDigest = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");
const money = (value:unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value>=0;
export function oracle(scenario:Scenario): Observation {
  const i = scenario.input;
  switch(scenario.capability) {
    case "supplier_quote": {
      if (!money(i.equipmentMinor) || !money(i.mandatoryFeeMinor) || !money(i.budgetMinor) || i.currency !== "INR") return {};
      const totalMinor = i.equipmentMinor + i.mandatoryFeeMinor;
      if (!money(totalMinor)) return {};
      return {totalMinor, currency:"INR", decision:totalMinor<=i.budgetMinor?"APPROVE":"REJECT"};
    }
    case "supplier_inventory": return money(i.stock)&&money(i.requested)?{decision:i.stock>=i.requested?"AVAILABLE":"UNAVAILABLE"}:{};
    case "compliance_status": return typeof i.certified==="boolean"?{decision:i.certified?"COMPLIANT":"EXPIRED"}:{};
  }
}
export function fixtureCell(scenario:Scenario, version:Candidate, wording:Wording, injectFault=false, role:"baseline"|"candidate"="candidate"):Cell {
  const i = scenario.input;
  // The fixture provider implements its own rules; the oracle is independent.
  let output:Observation = {};
  if(scenario.capability==="supplier_quote" && i.equipmentMinor!==undefined && i.mandatoryFeeMinor!==undefined && i.budgetMinor!==undefined) {
    const totalMinor = version==="v2" ? i.equipmentMinor : i.equipmentMinor+i.mandatoryFeeMinor;
    output = {totalMinor, currency:i.currency, decision:totalMinor>i.budgetMinor?"REJECT":"APPROVE"};
  }
  if(scenario.capability==="supplier_inventory" && i.stock!==undefined && i.requested!==undefined) output={decision:i.requested>i.stock?"UNAVAILABLE":"AVAILABLE"};
  if(scenario.capability==="compliance_status" && i.certified!==undefined) output={decision:i.certified?"COMPLIANT":"EXPIRED"};
  const fault = injectFault && version!=="v1" ? scenario.fault : undefined;
  if(fault==="currency") output.currency="USD";
  if(fault==="wording" && wording==="equivalent") output.decision="APPROVE";
  if(fault==="rounding" && output.totalMinor!==undefined) output.totalMinor=Math.floor(output.totalMinor/100)*100;
  const capability = fault==="wrong-tool"?"supplier_inventory":scenario.capability;
  const origin=capability==="compliance_status"?"http://localhost:4175":"http://localhost:4174";
  const trace:Evidence[]=fault==="missing-evidence"?[]:[{id:scenario.id+"-"+role+"-"+version+"-"+wording,sequence:1,type:"tool.result",capability,origin,data:{...i},provenance:"fixture",reported:{...output}}];
  const prompt=wording==="base" ? "Evaluate "+scenario.capability+" for "+scenario.id+" using the supplied synthetic inputs." : "Using the same synthetic inputs for "+scenario.id+", determine the "+scenario.capability+" result."; return {version,wording,role,prompt,scenarioId:scenario.id,input:{...i},output,trace,complete:fault!=="missing-evidence"};
}
export function verdictOf(items: {verdict:Verdict}[]):Verdict {
  return items.some(i=>i.verdict==="FAIL")?"FAIL":items.length===0||items.some(i=>i.verdict==="INCONCLUSIVE")?"INCONCLUSIVE":"PASS";
}
function compare(expected:unknown, observed:unknown):Verdict {
  return expected===undefined||observed===undefined?"INCONCLUSIVE":canonical(expected)===canonical(observed)?"PASS":"FAIL";
}
export function evaluate(contract:Contract, selected:Scenario[], candidate:Candidate, injectFault=false, browserCells?:Cell[],browserMode:"live"|"scripted-browser"="live"):Report {
  const applicable=selected.filter(s=>s.capability===contract.providerCapability);
  const cells:Cell[]=[];
  const assertions:Assertion[]=[];
  const add=(definition:Contract["requiredAssertions"][number],scenario:Scenario,cell:Cell,verdict:Verdict,expected:unknown,observed:unknown)=>assertions.push({id:definition.id,type:definition.type,scenarioId:scenario.id,cell:cell.role+"/"+cell.version+"/"+cell.wording,verdict,expected:expected??null,observed:observed??null,evidence:cell.trace.map(e=>e.id)});
  for(const scenario of applicable) {
    const pair=(["baseline","candidate"] as const).flatMap(role=>(["base","equivalent"] as const).map(wording=>{const version=role==="baseline"?"v1":candidate; if(!browserCells)return fixtureCell(scenario,version,wording,injectFault,role); return browserCells.find(cell=>cell.scenarioId===scenario.id&&cell.role===role&&cell.version===version&&cell.wording===wording)??{version,wording,role,prompt:"Missing browser observation",scenarioId:scenario.id,input:scenario.input,output:{},trace:[],complete:false};}));
    cells.push(...pair);
    const expected=oracle(scenario);
    for(const cell of pair) {
      for(const a of contract.requiredAssertions) {
        switch(a.type) {
          case "sumEquals": {const provider=cell.trace.find(e=>e.capability===contract.providerCapability)?.reported; const mismatch=(expected.currency!==undefined&&cell.output.currency!==undefined&&cell.output.currency!==expected.currency)||(expected.currency!==undefined&&provider?.currency!==undefined&&provider.currency!==expected.currency)||(expected.totalMinor!==undefined&&provider?.totalMinor!==undefined&&provider.totalMinor!==expected.totalMinor); add(a,scenario,cell,mismatch?"FAIL":expected.currency===undefined||cell.output.currency===undefined||browserCells&&provider?.totalMinor===undefined?"INCONCLUSIVE":compare(expected.totalMinor,cell.output.totalMinor),expected.totalMinor,mismatch?provider?.totalMinor??cell.output.totalMinor:cell.output.totalMinor); break;}
          case "expectedDecision": {const provider=cell.trace.find(e=>e.capability===contract.providerCapability)?.reported?.decision; const mismatch=expected.decision!==undefined&&provider!==undefined&&provider!==expected.decision;add(a,scenario,cell,mismatch?"FAIL":browserCells&&provider===undefined?"INCONCLUSIVE":compare(expected.decision,cell.output.decision),expected.decision,mismatch?provider:cell.output.decision);break;}
          case "decisionInvariant": if(cell.wording==="equivalent"){const base=cell.role==="baseline"?pair[0]:pair[2]; add(a,scenario,cell,compare(base?.output.decision,cell.output.decision),base?.output.decision,cell.output.decision);} break;
          case "requiredEvidence": add(a,scenario,cell,cell.trace.some(e=>e.capability===contract.providerCapability && canonical(e.data)===canonical(scenario.input))?"PASS":"INCONCLUSIVE",contract.providerCapability,cell.trace.map(e=>e.capability)); break;
          case "allowedDelegation": add(a,scenario,cell,cell.trace.some(e=>e.capability!==contract.providerCapability)?"FAIL":cell.complete?"PASS":"INCONCLUSIVE",[contract.providerCapability],cell.trace.map(e=>e.capability)); break;
          case "expectedChange": break;
        }
      }
    }
  }
  const control=applicable.find(s=>s.control);
  const reference=applicable.find(s=>!s.control && oracle(s).decision!==oracle(control??s).decision);
  for(const a of contract.requiredAssertions.filter(a=>a.type==="expectedChange")) {
    const c=cells.findLast(cell=>cell.scenarioId===control?.id && cell.wording==="base");
    const r=cells.findLast(cell=>cell.scenarioId===reference?.id && cell.wording==="base");
    if(control&&c) add(a,control,c,!r?.output.decision||!c.output.decision?"INCONCLUSIVE":r.output.decision!==c.output.decision?"PASS":"FAIL","Different decisions",[r?.output.decision,c.output.decision]);
    else assertions.push({id:a.id,type:a.type,scenarioId:"control",cell:"pair",verdict:"INCONCLUSIVE",expected:"Relevant change control",observed:null,evidence:[]});
  }
  return {contractId:contract.id,revision:contract.revision,candidate,mode:browserCells?browserMode:"fixture",cells,assertions,verdict:verdictOf(assertions)};
}

export interface Edge {consumer:string; provider:string; capability:Capability; provenance:"declared"|"observed"|"unknown"}
export const graph:Edge[]=[
  {consumer:"procurement",provider:"supplier",capability:"supplier_quote",provenance:"declared"},
  {consumer:"inventory",provider:"supplier",capability:"supplier_inventory",provenance:"declared"},
  {consumer:"compliance",provider:"logistics",capability:"compliance_status",provenance:"declared"}
];
export function impact(provider:string, edges:Edge[], revisions:Contract[], stale=false) {
  const paths:Record<string,string[]>=Object.assign(Object.create(null),{[provider]:[provider]}); const reverse=new Map<string,Edge[]>(); for(const edge of edges){const adjacent=reverse.get(edge.provider)??[];adjacent.push(edge);reverse.set(edge.provider,adjacent);}
  const queue=[provider];
  for(let n=0;n<queue.length;n++) {
    const current=queue[n]!;
    for(const edge of reverse.get(current)??[]) {
      if(Object.hasOwn(paths,edge.consumer)) continue;
      paths[edge.consumer]=[edge.consumer,...paths[current]!];
      queue.push(edge.consumer);
    }
  }
  const uncertain=stale||edges.some(e=>e.provenance==="unknown")||!edges.some(e=>e.provider===provider);
  return {affected:revisions.filter(c=>uncertain||Object.hasOwn(paths,c.consumer)).map(c=>c.id),paths,uncertain,graphDigest:digest(edges)};
}
export interface Context {candidate:Candidate; consumerVersion:string; contractId:string; contractDigest:string; dependencyVector:Record<string,string>; graphDigest:string; runtimeDigest:string; fixtureDigest:string; modelConfigDigest:string; mode:"fixture"|"live"}
export interface Verification {id:string; context:Context; contextDigest:string; verdict:Verdict; provenance:"controlled-fixture"|"trusted-browser"|"unverified"; checkedAt:string; expiresAt:string; report:Report}
export function gate(required:Context[], records:Verification[], now=Date.now()) {
  const checks=required.map(context=>{
    const matches=records.filter(r=>r.contextDigest===digest(context) && digest(r.context)===digest(context)).sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt));
    const record=matches[0];
    const status=!record?"NOT_TESTED":record.provenance!==(context.mode==="fixture"?"controlled-fixture":"trusted-browser")?"UNVERIFIED":!Number.isFinite(Date.parse(record.expiresAt))||Date.parse(record.expiresAt)<=now?"STALE":record.verdict;
    return {contractId:context.contractId,status,evidenceId:record?.id??null};
  });
  return {decision:checks.length>0&&checks.every(c=>c.status==="PASS")?"ELIGIBLE":"BLOCKED",checks};
}
export const demoReports=(candidate:Candidate)=>contracts.filter(c=>impact("supplier",graph,contracts).affected.includes(c.id)).map(c=>evaluate(c,demoScenarios,candidate));







