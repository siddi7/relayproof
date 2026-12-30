# Threat model

## Scope

All records are fictional procurement, stock and certification data. The agents only read named capabilities. The participating consumer gate decides adoption eligibility, with fixture/live provenance separation.

Trust boundaries:
- Browser UI and renderer are untrusted clients. Fixture evaluation runs on the API from controlled scenario code; no browser verdict payload can become a fixture PASS.
- The browser obtains explicit consent before retrieving distinct-origin peer networks. The official runtime loads peer data and runs the network in the caller's browser. Peer tool code is limited to the controlled read-only bridge. The user key goes to the selected inference router, never intentionally into agent requests or reports. No private-context fields are shared.
- The loopback demo does not accept arbitrary URLs, external scans or arbitrary code. The isolated worker allows only local app/peer origins and exact approved model API paths. Scripted inference is intercepted before network transport. Live diagnostics use the pinned OpenRouter INTELLECT-4 Free model and reject unexpected model requests and redirects. Runner tokens and user inference keys are separate. The application API proxy removes cookies/authorization so local runtime setup cookies do not reach the backend.
- PostgreSQL has append-only triggers for registry and evidence records, foreign keys, uniqueness, parameterized statements and job locking. Privileged database administrators are trusted. Hashes track observed content and context, not publisher authentication.
- The API validates contracts and payloads, limits request sizes and rates, authenticates mutation/runner calls with separate environment tokens, and does not accept arbitrary client verdicts. Scripted or canonical-only browser diagnostics remain separate from live release records. Full approved live jobs must supply the exact scoped cells, match observed artifact hashes and verify model-response metadata; assertions are recomputed on the server. The current local evidence is scripted.

## Limitations and operational practices

Local app/peer servers bind only loopback. A production deployment must require HTTPS, restrict public mutations, protect the DB, isolate credentials, and set appropriate CSP and CORS headers. The public artifact CORS header allows read access; the bridge permits only the explicitly named caller origin. The runtime's localhost setup cookie is a development limitation; use different host names and test key canaries only. Production use should review upstream runtime behavior against current specification, including all consent and redirect handling. The local diagnostic worker has bounded per-cell requests and timeouts; no live budget has been supplied.

No real purchases, private records, writes, or chain-of-thought collection. Reports include only typed synthetic facts, exact artifact digests, scope and timestamps. Runtime trace previews can include model text in the visitor's own tab, so avoid sensitive prompts and avoid uploading arbitrary runtime exports. The server probe endpoint strips supplied prompt text from its persisted diagnostics. A signed runner could submit false observations if compromised; authenticated provenance is not proof of correctness.

The demo does not prevent provider regressions, make unavailable peers safe, or prove universal policy adherence. Unknown graph dependencies expand the selection; missing evidence blocks. Stale evidence is never reused for a new context.

## Optional NVIDIA inference gateway

The disabled-by-default NVIDIA publisher relay adds a controlled inference destination for synthetic prototype use. It keeps the operator API key server-side and rejects visitor Authorization headers. The pin, allowed function names, body and token limits, deadline, shared persistent daily budget and PostgreSQL advisory lock bound the upstream operation. Browser origin validation does not authenticate a caller, and allowed tool names do not prove prompt content is synthetic. Public requests can consume the shared budget. Inference text is sent to the selected NVIDIA endpoint and is not persisted by the relay. The browser continues to own peer consent and action execution. See [configuration and limitations](nvidia.md).

