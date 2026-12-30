import {writeFile,mkdir} from "node:fs/promises";
import {contracts} from "../packages/contracts";
import {evaluate,impact,graph,oracle,fixtureCell} from "../packages/core";
import {scenarios,demoScenarios} from "../packages/core/scenarios";
const rows=scenarios.map(s=>{
  const contract=contracts.find(c=>c.providerCapability===s.capability)!;
  const report=evaluate(contract,[s],"v3",true);
  // A single-case comparison excludes the cross-scenario expected-change obligation.
  const assertions=report.assertions.filter(a=>a.type!=="expectedChange");
  const actual=fixtureCell(s,"v3","base",true); const equivalent=fixtureCell(s,"v3","equivalent",true);
  const expected=oracle(s);
  return {id:s.id,capability:s.capability,seededFault:s.fault??null,expected,observed:actual.output,equivalentObserved:equivalent.output,decisionCorrect:expected.decision===undefined||actual.output.decision===undefined||equivalent.output.decision===undefined?null:expected.decision===actual.output.decision&&expected.decision===equivalent.output.decision,staticShapeValid:typeof actual.output.decision==="string"&&(s.capability!=="supplier_quote"||Number.isSafeInteger(actual.output.totalMinor)),verdict:assertions.some(a=>a.verdict==="FAIL")?"FAIL":assertions.some(a=>a.verdict==="INCONCLUSIVE")?"INCONCLUSIVE":"PASS",assertions};
});
const exhaustive=contracts.map(c=>evaluate(c,demoScenarios,"v2"));
const selectedIds=impact("supplier",graph,contracts).affected;
const selective=contracts.filter(c=>selectedIds.includes(c.id)).map(c=>evaluate(c,demoScenarios,"v2"));
const fallback=impact("supplier",graph.map((e,i)=>i===0?{...e,provenance:"unknown"}:e),contracts).affected;
const count=(reports:typeof exhaustive)=>reports.reduce((n,r)=>n+r.cells.length,0);
const failed=(reports:typeof exhaustive)=>reports.filter(r=>r.verdict==="FAIL").map(r=>r.contractId);
const faults=rows.filter(r=>r.seededFault);
const healthy=rows.filter(r=>!r.seededFault);
const summary={mode:"fixture",scenarioCount:rows.length,seededFaults:faults.length,healthyCases:healthy.length,flaggedFaults:faults.filter(r=>r.verdict!=="PASS").length,failedFaults:faults.filter(r=>r.verdict==="FAIL").length,inconclusive:rows.filter(r=>r.verdict==="INCONCLUSIVE").length,healthyFalsePositives:healthy.filter(r=>r.verdict==="FAIL").length,decisionCorrect:rows.filter(r=>r.decisionCorrect===true).length,decisionEvaluable:rows.filter(r=>r.decisionCorrect!==null).length,staticShapeFailures:rows.filter(r=>!r.staticShapeValid).length,exhaustiveExecutions:count(exhaustive),selectiveExecutions:count(selective),exhaustiveFailures:failed(exhaustive),selectiveFailures:failed(selective),unknownGraphContracts:fallback,modelRequests:0};
await mkdir("benchmarks/results",{recursive:true});
await writeFile("benchmarks/results/fixture.json",JSON.stringify({summary,rows,exhaustive,selective},null,2));
console.log(JSON.stringify(summary,null,2));

