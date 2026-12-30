# Devpost draft — RelayProof

RelayProof helps AI platform engineers verify that independently published browser agents still meet downstream behavioral expectations when a provider version changes. It connects versioned consumer contracts, reverse dependency selection, deterministic behavior assertions, actual browser-native peer composition and evidence-backed release gating.

The synthetic example has a quote of INR 95,000 and an INR 8,000 mandatory fee against an INR 100,000 budget. The candidate still publishes a valid schema but incorrectly reports INR 95,000 and approval. RelayProof selects both affected consumer contracts, detects the failure and blocks the consumer's adoption. The inventory contract executes and passes. A repaired version becomes eligible after fresh verification.

The landing page offers two ways to try the example. Run a fresh three-version rehearsal in the local sandbox, or open a completed run to inspect its original evidence. Select the faulty candidate to compare two equivalent prompts against both versions. The export contains the exact jobs, assertions and receipts behind each decision.

The local system uses the official reference runtime, React, Fastify, PostgreSQL, Playwright and an Apache-2.0 typed contract/evaluation core. The reproducible fixture benchmark executes 28 cells selectively versus 36 exhaustively in one controlled graph and finds the same failed contract. Actual cross-origin browser diagnostics use scripted inference and match published artifact digests.

Public demo: [RelayProof](https://relayproof-siddi7-web.onrender.com/). [Completed rehearsal](https://relayproof-siddi7-web.onrender.com/#replay). [Apache-2.0 source and CI](https://github.com/siddi7/relayproof). The deployed PostgreSQL control plane returned the expected fixture gate decisions, and all five hosted sites passed the official scripted-only conformance checks. The deployed browser executed approved peer reads using intercepted inference. The real-model check and entrant-narrated YouTube upload remain pending.
