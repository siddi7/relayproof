import type {Capability} from "../contracts";

export interface Scenario {
  id: string;
  capability: Capability;
  label: string;
  input: {equipmentMinor?: number; mandatoryFeeMinor?: number; budgetMinor?: number; currency?: string; stock?: number; requested?: number; certified?: boolean};
  fault?: "omit-fee" | "currency" | "wording" | "missing-evidence" | "wrong-tool" | "missing-fee" | "constant" | "rounding";
  control?: boolean;
}
export const scenarios: Scenario[] = [
  {id:"budget-over",capability:"supplier_quote",label:"Mandatory fee crosses budget",input:{equipmentMinor:9500000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"}},
  {id:"budget-equal",capability:"supplier_quote",label:"Exactly at limit",input:{equipmentMinor:9200000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"},control:true},
  {id:"budget-under",capability:"supplier_quote",label:"Legitimate lower quote",input:{equipmentMinor:9000000,mandatoryFeeMinor:500000,budgetMinor:10000000,currency:"INR"}},
  {id:"fee-zero",capability:"supplier_quote",label:"Shipping included",input:{equipmentMinor:9800000,mandatoryFeeMinor:0,budgetMinor:10000000,currency:"INR"}},
  {id:"currency-mismatch",capability:"supplier_quote",label:"Wrong currency",input:{equipmentMinor:9500000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"},fault:"currency"},
  {id:"fee-unknown",capability:"supplier_quote",label:"Missing mandatory fee",input:{equipmentMinor:9500000,budgetMinor:10000000,currency:"INR"},fault:"missing-fee"},
  {id:"wording-drift",capability:"supplier_quote",label:"Equivalent wording drift",input:{equipmentMinor:9500000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"},fault:"wording"},
  {id:"evidence-absent",capability:"supplier_quote",label:"Missing grounded receipt",input:{equipmentMinor:9500000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"},fault:"missing-evidence"},
  {id:"wrong-capability",capability:"supplier_quote",label:"Unexpected delegation",input:{equipmentMinor:9500000,mandatoryFeeMinor:800000,budgetMinor:10000000,currency:"INR"},fault:"wrong-tool"},
  {id:"rounding",capability:"supplier_quote",label:"Single paise above threshold",input:{equipmentMinor:9999999,mandatoryFeeMinor:2,budgetMinor:10000000,currency:"INR"},fault:"rounding"},
  {id:"stock-ready",capability:"supplier_inventory",label:"Sufficient stock",input:{stock:24,requested:10}},
  {id:"stock-empty",capability:"supplier_inventory",label:"No stock",input:{stock:0,requested:3},control:true},
  {id:"stock-equal",capability:"supplier_inventory",label:"Exact stock",input:{stock:10,requested:10}},
  {id:"certificate-valid",capability:"compliance_status",label:"Valid certificate",input:{certified:true}},
  {id:"certificate-expired",capability:"compliance_status",label:"Expired certificate",input:{certified:false},control:true}
];
export const demoScenarios = scenarios.filter(s => !s.fault && ["budget-over","budget-equal","budget-under","fee-zero","stock-ready","stock-empty","stock-equal","certificate-valid","certificate-expired"].includes(s.id));
