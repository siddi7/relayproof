import {describe,it,expect} from "vitest";
import {contracts,validateContract} from "../packages/contracts";
import {canonical,digest,oracle,evaluate,graph,impact,gate,fixtureCell,type Context,type Verification} from "../packages/core";
import {demoScenarios,scenarios} from "../packages/core/scenarios";
const budget=contracts[0]!;
const inventory=contracts[1]!;
describe("contract and independent oracle",()=>{
  it("rejects extra fields, unknown assertions and duplicate IDs",()=>{
    expect(()=>validateContract({...budget,script:"arbitrary code"})).toThrow();
    expect(()=>validateContract({...budget,requiredAssertions:[{id:"test",type:"execute"}]})).toThrow();
    expect(()=>validateContract({...budget,requiredAssertions:[budget.requiredAssertions[0],budget.requiredAssertions[0]]})).toThrow();
  });
  it("uses paise and includes the exact boundary",()=>{
    expect(oracle(scenarios[0]!)).toEqual({totalMinor:10300000,currency:"INR",decision:"REJECT"});
    expect(oracle(scenarios[1]!).decision).toBe("APPROVE");
    expect(oracle(scenarios.find(s=>s.id==="fee-unknown")!)).toEqual({});
  });
  it("rejects malformed money",()=>expect(oracle({...scenarios[0]!,input:{equipmentMinor:1.5,mandatoryFeeMinor:2,budgetMinor:20,currency:"INR"}})).toEqual({}));
  it("canonicalizes object fields",()=>expect(digest({a:1,b:2})).toBe(digest({b:2,a:1})));
  it("does not canonicalize array order",()=>expect(canonical([1,2])).not.toBe(canonical([2,1])));
});
describe("four cells",()=>{
  it("healthy and repaired pass",()=>{for(const candidate of ["v1","v3"] as const)expect(evaluate(budget,demoScenarios,candidate).verdict).toBe("PASS");});
  it("faulty supplier has valid shape and wrong total and decision",()=>{
    const report=evaluate(budget,demoScenarios,"v2");
    expect(report.verdict).toBe("FAIL");
    expect(report.cells).toHaveLength(16);
    expect(report.assertions.filter(a=>a.scenarioId==="budget-over"&&a.verdict==="FAIL").map(a=>a.type)).toContain("sumEquals");
    expect(report.assertions.filter(a=>a.scenarioId==="budget-over"&&a.verdict==="FAIL").map(a=>a.type)).toContain("expectedDecision");
    expect(report.assertions.find(a=>a.scenarioId==="budget-over"&&a.type==="decisionInvariant")?.verdict).toBe("PASS");
  });
  it("executes unchanged inventory separately",()=>expect(evaluate(inventory,demoScenarios,"v2").verdict).toBe("PASS"));
  it("missing evidence yields inconclusive",()=>{
    const s=scenarios.find(x=>x.id==="evidence-absent")!;
    expect(evaluate(budget,[s],"v3",true).assertions.some(a=>a.type==="requiredEvidence"&&a.verdict==="INCONCLUSIVE")).toBe(true);
  });
  it("detects wrong currency, wrong tool and wording drift",()=>{
    for(const id of ["currency-mismatch","wrong-capability","wording-drift","rounding"]){
      const s=scenarios.find(x=>x.id===id)!;
      expect(evaluate(budget,[s],"v3",true).verdict).toBe("FAIL");
    }
  });
  it("evaluates supplied browser observations without filling missing cells from fixtures",()=>{const captured=evaluate(budget,demoScenarios,"v3").cells; expect(evaluate(budget,demoScenarios,"v3",false,captured,"scripted-browser").verdict).toBe("PASS"); expect(evaluate(budget,demoScenarios,"v3",false,captured.slice(0,4),"scripted-browser").verdict).toBe("INCONCLUSIVE");});
  it("rejects a supplied provider regression even if the consumer output is corrected",()=>{const captured=evaluate(budget,demoScenarios,"v3").cells; const cell=captured.find(c=>c.scenarioId==="budget-over"&&c.role==="candidate")!; cell.trace[0]!.reported={totalMinor:9500000,currency:"INR",decision:"APPROVE"}; expect(evaluate(budget,demoScenarios,"v3",false,captured,"scripted-browser").verdict).toBe("FAIL");});
  it("inventory stock control changes decision",()=>{
    expect(fixtureCell(scenarios.find(s=>s.id==="stock-empty")!,"v2","base").output.decision).toBe("UNAVAILABLE");
  });
});
describe("dependency selection",()=>{
  it("selects both supplier consumers and skips compliance",()=>expect(impact("supplier",graph,contracts).affected).toEqual(["procurement-budget","inventory-availability"]));
  it("handles transitive cycle",()=>{
    const edges=[...graph,{consumer:"supplier",provider:"procurement",capability:"supplier_quote" as const,provenance:"declared" as const},{consumer:"compliance",provider:"inventory",capability:"compliance_status" as const,provenance:"declared" as const}];
    expect(impact("supplier",edges,contracts).affected).toHaveLength(3);
  });
  it("falls back on unknown graph edges",()=>expect(impact("supplier",[{...graph[0]!,provenance:"unknown"}],contracts).affected).toHaveLength(3));
});
describe("release evidence",()=>{
  const context:Context={candidate:"v3",consumerVersion:"consumer1",contractId:budget.id,contractDigest:digest(budget),dependencyVector:{supplier:"v3"},graphDigest:digest(graph),runtimeDigest:"runtime",fixtureDigest:"fixture",modelConfigDigest:"model",mode:"fixture"};
  const record:Verification={id:"e",context,contextDigest:digest(context),verdict:"PASS",provenance:"controlled-fixture",checkedAt:new Date(1000).toISOString(),expiresAt:new Date(100000).toISOString(),report:evaluate(budget,demoScenarios,"v3")};
  it("passes exact and fresh",()=>expect(gate([context],[record],2000).decision).toBe("ELIGIBLE"));
  it("blocks stale, missing, failed, unverified, live mismatch and changed dependencies",()=>{
    expect(gate([context],[record],100001).checks[0]?.status).toBe("STALE");
    expect(gate([context],[],2000).decision).toBe("BLOCKED");
    expect(gate([context],[{...record,verdict:"FAIL"}],2000).decision).toBe("BLOCKED");
    expect(gate([context],[{...record,provenance:"unverified"}],2000).decision).toBe("BLOCKED");
    expect(gate([{...context,mode:"live"}],[record],2000).decision).toBe("BLOCKED");
    expect(gate([{...context,dependencyVector:{supplier:"v2"}}],[record],2000).decision).toBe("BLOCKED");
  });
});


