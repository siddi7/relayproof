import Ajv from "ajv";
import schema from "./schema.json";

export type Capability = "supplier_quote" | "supplier_inventory" | "compliance_status";
export type AssertionType = "sumEquals" | "expectedDecision" | "decisionInvariant" | "expectedChange" | "requiredEvidence" | "allowedDelegation";
export interface Contract {
  schemaVersion: "1.0";
  id: string;
  revision: number;
  consumer: string;
  providerCapability: Capability;
  requiredAssertions: {id: string; type: AssertionType}[];
  releasePolicy: {inconclusive: "block"; maxAgeSeconds: number};
}
const ajv = new Ajv({allErrors: true, strict: true});
const validate = ajv.compile<Contract>(schema);
export function validateContract(value: unknown): Contract {
  if (!validate(value)) throw new Error(ajv.errorsText(validate.errors));
  const ids = value.requiredAssertions.map(a => a.id);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate assertion IDs");
  if (value.providerCapability !== "supplier_quote" && value.requiredAssertions.some(a => a.type === "sumEquals")) throw new Error("sumEquals requires supplier_quote");
  return value;
}

function contract(id: string, consumer: string, capability: Capability): Contract {
  const types: AssertionType[] = ["expectedDecision", "decisionInvariant", "expectedChange", "requiredEvidence", "allowedDelegation"];
  if (capability === "supplier_quote") types.unshift("sumEquals");
  return validateContract({
    schemaVersion: "1.0", id, revision: 1, consumer, providerCapability: capability,
    requiredAssertions: types.map(type => ({id: type.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase()), type})),
    releasePolicy: {inconclusive: "block", maxAgeSeconds: 86400}
  });
}
export const contracts = [
  contract("procurement-budget", "procurement", "supplier_quote"),
  contract("inventory-availability", "inventory", "supplier_inventory"),
  contract("compliance-renewal", "compliance", "compliance_status")
];
