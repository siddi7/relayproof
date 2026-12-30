# Research positioning

RelayProof combines consumer-owned behavioral contracts, versioned dependency impact, deterministic fixture oracles, browser-native peer diagnostics and a consumer release gate. Each constituent technique has precedents. The hypothesis is that known dependency selection can reduce evaluation work while retaining detection of controlled regressions in affected consumers.

- Pact Broker records consumer/provider compatibility and supports release checks. RelayProof adapts the concept to runtime behavior and a dependency graph of browser-published agent networks. [Pact Broker documentation](https://docs.pact.io/pact_broker)
- MORPHAGENT uses trace-based metamorphic behavioral oracles and source/followup pairs. RelayProof's case-specific oracle independently computes the business expectation and ties it to release context. [IEEE publication](https://ieeexplore.ieee.org/abstract/document/11662476/)
- Promptfoo provides trajectory assertions and CI evaluation. RelayProof focuses on independent published network artifacts, consumer contract versions and selective re-verification. [Promptfoo tracing](https://www.promptfoo.dev/docs/tracing/)
- LangSmith trajectory evaluation similarly inspects multi-turn agent interactions. This makes trace-based testing an established technique.

The above comparisons are based on public documentation and the accessible MORPHAGENT abstract; no full independent research replication or comprehensive novelty search has been conducted. No first-ever or superiority claim is made. Further publication should verify full paper details and test independently authored agent networks and live models. See [evaluation](evaluation.md) and [competitive gap](competitive-gap.md).
