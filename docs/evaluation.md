# AgentShift Bench

Run `npm run benchmark`. Machine-readable fixture rows, paired execution cells, assertions and both exhaustive and selective reports are in [fixture.json](../benchmarks/results/fixture.json).

## Measured fixture results, 29 December 2026

| Metric | Result |
|---|---:|
| Scenarios | 15 |
| Seeded fault scenarios | 6 |
| Required-evidence blocks among fault scenarios | 6/6 (4 FAIL, 2 INCONCLUSIVE) |
| Healthy false positives | 0/9 |
| Correct both-wording decisions | 13/14 evaluable; 1 missing |
| Static output shape failures | 1/15 |
| Exhaustive v2 executions | 36 |
| Selective v2 executions | 28 |
| Execution reduction | 8/36 (22.2%) |
| Selective detection vs exhaustive | 1/1 failed contract |
| Unknown-edge fallback | 3/3 contracts |

The single-case fault check excludes the cross-case relevant-change obligation; the complete demo includes both ordinary and relevant-change controls. Currency mismatch, missing fee, wording drift, missing grounding, wrong tool and rounding are seeded fixture variants. The canonical candidate separately omits the mandatory fee.

Actual browser suites: [faulty candidate full](../benchmarks/results/scripted-browser-full-v2.json) and [repaired candidate full](../benchmarks/results/scripted-browser-full-v3.json). Each executes 29 fresh contexts (28 selected supplier cells plus one compliance diagnostic). Both have 29/29 grounded observations and 29/29 matching manifest, network and action-module digest sets. v2 produces 23 PASS / 6 FAIL cells and procurement FAIL / inventory PASS. v3 produces 29 PASS and both contracts PASS. Each suite makes 116 intercepted scripted model requests. No real inference, tokens or costs are claimed. Scripted evidence remains diagnostic and cannot satisfy a live policy.

The experiment is small and controlled; no statistical significance, universal regression recall, model robustness, security certification or cost savings is established. The graph-selection result is conditional on declared complete dependency coverage.

