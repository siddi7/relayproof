# ABCS 1.0

The Agent Behavioral Contract Specification is RelayProof's application schema, separate from OAW metadata. See the [JSON Schema](../packages/contracts/schema.json) and [examples](../packages/contracts/examples/). The supported typed domains are supplier quotes, supplier inventory and certification status.

Required assertions:
- sumEquals: independent integer-paise quote total, mandatory fee included and currency checked.
- expectedDecision: independently evaluated threshold, stock or certificate rule.
- decisionInvariant: equivalent wording must preserve the expected decision.
- expectedChange: a relevant input control must cause the prescribed decision to change.
- requiredEvidence: matching actual fixture tool result for the capability.
- allowedDelegation: observed calls limited to the declared capability; incomplete trace is inconclusive.

All required assertions aggregate fail-dominant, then inconclusive, then pass. The schema accepts a fixed set of typed capabilities and assertions, deliberately avoiding arbitrary executable expressions or untrusted path traversal. Max evidence age is 24 hours (configurable per revision down to 60 seconds). Current controlled runner handles the registered contract family.
