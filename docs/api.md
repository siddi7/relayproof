# API and data model

Base path local: http://127.0.0.1:4176. Dashboard uses a same-origin API proxy.

| Method / endpoint | Behavior |
|---|---|
| GET /health, /ready | Process and real PostgreSQL readiness |
| GET /api/v1/demo | Synthetic registry, revisions, graph, fixture outcomes, recent diagnostic summaries |
| GET /api/v1/networks | Current registered versions |
| POST /api/v1/networks | Scoped registration of a known local provider bundle |
| POST /api/v1/networks/:id/versions | Register observed bytes for the exact named local network |
| GET /api/v1/contracts | Current immutable revisions |
| POST /api/v1/contracts | Authenticated validated next revision for a registered consumer |
| GET /api/v1/dependencies/:id | Declared graph digest and impact paths |
| GET /api/v1/impact/:versionId | Affected contract IDs for a known supplier version |
| POST /api/v1/verifications | Token required; fixture verification of v1/v2/v3 |
| POST /api/v1/demo/verify | Bounded local synthetic sandbox, enabled only by local development launcher |
| GET /api/v1/verifications/:id | Bounded evidence retrieval |
| GET /api/v1/verifications/:id/trace | Actual stored fixture cells and tool receipts |
| GET /api/v1/compatibility | Recent fixture verification records |
| POST /api/v1/release/check | Exact context gate, live default; explicit fixture mode for no-key demonstration |
| POST /api/v1/runner/jobs | Separate runner token, scoped known versions / canonical diagnostic request |
| POST /api/v1/runner/jobs/:id/complete | Scoped result payload, validates cells, actual network/manifest/action-module digests and permitted fact fields; full approved live jobs recompute live records |
| GET /api/v1/browser-probes | Recent sanitized authenticated browser diagnostics |

Mutation authentication uses a hashed comparison against separately configured local tokens. The API accepts only the token in the Authorization header. The browser UI uses a bounded loopback sandbox. Remote public access should disable that sandbox and only expose synthetic reads. The application proxy strips cookies and authorization. Direct CI API requests use CI-specific tokens.

Example release request: `{"candidate":"v2","mode":"fixture"}`. Returns decision and per-contract status/evidence IDs. Required stale, missing, failed, inconclusive or unverified checks block. HTTP errors contain structured codes. Fastify applies a 64 KiB request limit, validation and rate limits.

Database schema resides in `apps/api/migrations`. Version, contract, graph and evidence records cannot be updated or deleted through ordinary database mutations; privileged administrators can still alter the database. There is no cryptographic identity assertion.

## Landing preview and recorded rehearsal

`GET /api/v1/demo/preview` returns the current fixture decision and canonical observed quote in integer minor units for each supplier version. A missing observation returns null. This projection keeps historical reports out of the first page load.

Fixture verification commits the job's evidence and its original gate decision together. The web rehearsal exports the returned job IDs and the exact evidence IDs in each gate. The completed-run view reads a saved export from the web build. Current policy decisions come from the control plane.

`GET /api/v1/agent/evidence` provides the six current candidate/policy decisions and their exact required contract checks. Each available record includes its evidence ID, timestamps and the first failed assertion. The grounded chat action uses this projection to answer gate questions with a bounded amount of current data. The contract-list action reads the public contract registry and selects the identifying fields and required assertion IDs.
