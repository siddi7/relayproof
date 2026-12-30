import {CheckCircle2, Circle, XCircle, AlertTriangle, LoaderCircle} from "lucide-react";
import type {Contract} from "../../packages/contracts";
import type {Candidate, Edge, Verification, Cell, Assertion} from "../../packages/core";

export type Gate={decision:string;checks:{contractId:string;status:string;evidenceId:string|null}[]};
export type Version={id:string;label:string;origin:string;network_id:string;artifact_digest:string;manifest_digest:string;network_digest:string};
export type Probe={id:string;createdAt:string;mode:string;results:{cell:string;verdict:string;exact:boolean}[]};
export type Data={
  demoWritable?:boolean;
  contracts:(Contract&{digest:string})[];
  versions:Record<string,Version>;
  graph:Edge[];
  impact:{affected:string[];paths:Record<string,string[]>;uncertain:boolean;graphDigest:string};
  records:Verification[];
  gates:Record<Candidate,Gate>;
  liveGates:Record<Candidate,Gate>;
  browserProbes:Probe[];
};
export type RunResult={jobId:string;gate:Gate;candidate:Candidate;records:Verification[]};
export const versionList:Candidate[]=["v1","v2","v3"];
export const versionInfo={
  v1:{label:"Healthy baseline",description:"Establish the expected behavior.",tone:"mint"},
  v2:{label:"Faulty candidate",description:"The mandatory fee is omitted.",tone:"coral"},
  v3:{label:"Repaired candidate",description:"Verify the corrected behavior.",tone:"violet"}
};
export const contractTitles:Record<string,string>={
  "procurement-budget":"Procurement budget",
  "inventory-availability":"Inventory availability",
  "compliance-renewal":"Compliance renewal"
};
export const names:Record<string,string>={supplier:"Northstar Supply",logistics:"Meridian Compliance"};
export const money=(minor:unknown)=>typeof minor==="number"?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(minor/100):"—";
export const short=(value:string|undefined)=>value?value.slice(0,12):"—";
export const title=(value:string)=>value.replaceAll("-"," ").replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
export function dateLabel(value:string) {
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
}
export const statusClass=(status:string)=>["PASS","ELIGIBLE","COMPLETE"].includes(status)?"good":["FAIL","BLOCKED","ERROR"].includes(status)?"bad":["RUNNING","SELECTED"].includes(status)?"active":"warn";
export function Badge({status}:{status:string}){
  const style=statusClass(status);
  const Icon=style==="good"?CheckCircle2:style==="bad"?XCircle:status==="RUNNING"?LoaderCircle:status==="INCONCLUSIVE"||status==="STALE"?AlertTriangle:Circle;
  return <span className={"badge "+style}><Icon size={13} className={status==="RUNNING"?"spin":undefined}/>{status.replaceAll("_"," ")}</span>;
}
export async function api<T>(path:string,options?:RequestInit):Promise<T>{
  const response=await fetch(path,options);
  if(!response.ok){
    const error=await response.json().catch(()=>({code:"NETWORK_ERROR"}));
    throw Error(error.message??error.code??"Request failed");
  }
  return response.json();
}
export function exactRecords(data:Data,candidate:Candidate,mode:"fixture"|"live"="fixture"){
  const gate=mode==="live"?data.liveGates[candidate]:data.gates[candidate];
  return data.records.filter(record=>record.context.candidate===candidate&&gate?.checks.some(check=>check.evidenceId===record.id));
}
export function scenarioCell(record:Verification|undefined,scenarioId="budget-over",role:"baseline"|"candidate"="candidate",wording:"base"|"equivalent"="base"){
  return record?.report.cells.find(cell=>cell.scenarioId===scenarioId&&cell.role===role&&cell.wording===wording);
}
export function cellAssertions(record:Verification,cell:Cell){
  return record.report.assertions.filter(assertion=>assertion.scenarioId===cell.scenarioId&&assertion.cell===cell.role+"/"+cell.version+"/"+cell.wording);
}
export function verdictFor(assertions:Assertion[]){
  if(assertions.some(a=>a.verdict==="FAIL"))return "FAIL";
  if(!assertions.length||assertions.some(a=>a.verdict==="INCONCLUSIVE"))return "INCONCLUSIVE";
  return "PASS";
}
export function downloadJson(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
