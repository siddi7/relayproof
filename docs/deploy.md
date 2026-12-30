# Deployment and local operation

## Portable setup

Node 22.12+, Git, PostgreSQL 17, Chromium. `npm ci` installs the lockfile. `npm run agent:build` clones and pins the official runtime if absent, then generates and validates each bundle. `docker compose up -d postgres` starts the loopback PostgreSQL instance. `npm run migrate` applies numbered migrations. `npm run dev` starts the API at 4176, dashboard at 4173 and peers at 4174/4175.

Default database URI is `postgresql://relayproof:relayproof_dev@127.0.0.1:54329/relayproof` for the isolated local demo. Use `DATABASE_URL` with a unique database credential in other environments. The `.env.example` file lists settings; export values in the shell (the dev launcher only authorizes its loopback fixture sandbox).

On the current Windows workstation, system PostgreSQL directories lacked the server binaries. A downloaded portable PostgreSQL 17.12 server was initialized in the ignored .local directory and started on port 54329. The portable package is a local implementation/testing resource, not a project dependency. Docker Compose remains the recommended clean-checkout setup.

## Browser diagnostics

Set separate random `RELAYPROOF_TOKEN` and `RELAYPROOF_RUNNER_TOKEN` values in the API/terminal environment. Launch dev, then run `npm run probe`. The separate worker can run the full selected matrix with npm run probe -- --full and the repaired matrix with npm run probe -- --full --repair. With the runner token, it creates a scoped diagnostic job and completes it with actual observed known peer artifact hashes and sanitized facts. Without runner token, it exports a local diagnostic JSON only. The scripted worker uses 9 fresh contexts and never needs a real key.

The visitor live path is exposed through Agent workspace and the official AI model settings. Real inference must be configured and explicitly authorized by the user, with bounded spending. User keys remain on the visitor's browser. For a separate CI worker, a scoped OpenRouter key may be configured locally via `RELAYPROOF_OPENROUTER_KEY`, with `RELAYPROOF_LIVE_APPROVED=1` and the user's explicit inference allowance. `npm run probe -- --live` executes the full bounded selected scenario suite using the pinned INTELLECT-4 Free model and the same actual browser runtime. Approved live execution requires the full profile (28 supplier cells and one compliance diagnostic), a separate runner token, matching artifact and context hashes, verified model-response metadata, complete observations, and required deterministic assertions. The server recomputes a scoped live report and the release broker evaluates its exact context. No real mode has been run.

## Public deployment preparation

The [Render Blueprint](../render.yaml) and `npm run start:production` implement the read-only public release profile. See [final submission checklist](submission-checklist.md) for exact account, URL, checker and narration steps. The public build profile pins `prime-intellect/intellect-4:free` on OpenRouter. The local build defaults to Otari so existing scoped diagnostic automation remains reproducible, and the browser pins INTELLECT-4 when the visitor configures OpenRouter.

- Obtain permission for public publication, select approved free HTTPS hosts and durable PostgreSQL. Restrict API and DB externally; deploy the API behind a same-origin proxy.
- Configure `RELAYPROOF_WEB_ORIGIN`, `RELAYPROOF_SUPPLIER_ORIGIN`, and `RELAYPROOF_LOGISTICS_ORIGIN` to the three actual HTTPS origins, then regenerate all bundles with `npm run agent:build`. Configure matching values at API startup.
- Host `dist/web` after `npm run build`, supplier public directory, and logistics public directory. Supplier preserves the immutable version subpaths.
- Public artifact responses require `Access-Control-Allow-Origin: *` on manifest, network, links and discovery JSON. The bridge must be frameable by the exact approved caller; grant `connect-src` and `frame-src` for named peers and the approved router. Do not send the user router credential to peers. Apply a sandbox-worker CSP from the upstream hosting reference. No public admin mutation or local demo mode.
- Seed the public read-only fixture demonstration through a scoped private operator before judging. Verify access without a key and arrange authorized bounded free model access if required. Run the official checker on actual public URLs and record all results.

The entrant has authorized publication of the source and demo on free hosting. Paid resources and submission remain separate decisions. Confirm the actual public URLs and account usage before reporting a deployment.



