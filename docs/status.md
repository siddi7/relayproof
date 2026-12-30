# RelayProof build status — 29 December 2026

## Local milestones

### NVIDIA NIM backup, 31 December 2026

The user approved a disabled-by-default bounded publisher gateway for `moonshotai/kimi-k3.1-pro` and reviewer instructions for their own API keys. The NVIDIA-hosted endpoint returned HTTP 200 to unauthenticated OPTIONS requests from both the public and local origins, with no Access-Control-Allow-Origin header. The official browser runtime therefore uses the supported publisher-funded router profile when NVIDIA is selected. The key stays in the local operator gateway or private Render environment. No real credential was loaded or used and no authenticated NVIDIA request was made.

Added `apps/api/nvidia-relay.ts`, `apps/api/migrations/003_nim_relay_budget.sql`, `packages/browser-adapter/nvidia-profile.json`, `apps/web/nvidia.tsx`, `scripts/start-nvidia-local.ps1`, and tests for gateway restrictions and the official browser runtime. Updated `apps/api/server.ts`, `apps/web/src.tsx`, `scripts/build-agents.mjs`, `scripts/check-release.mjs`, `scripts/dev.ts`, `vite.config.ts`, five generated site wrappers, `.env.example`, CI and reviewer documentation. The gateway's shared persistent allowance defaults to 30 UTC requests per day with a maximum of 60, one concurrent request, 1,024 completion tokens, no redirects or retries, exact destination and pinned model. Public deployment defaults remain OpenRouter and the NVIDIA relay is disabled. Reviewer instructions are in [NVIDIA BYOK](nvidia.md).

Observed verification:

- `npm run agent:build` with `RELAYPROOF_ROUTER_PROFILE=nvidia-nim` — all five official network build/check pairs exit 0.
- `RELAYPROOF_DB_TEST=1 npm test` with the real local validation PostgreSQL — 22/22 tests passed, including gateway mock request/lock/budget checks. The new migration and disabled status endpoint were exercised on PostgreSQL.
- `npm run typecheck`, `npm run lint`, `npm run build` — exit 0.
- `npm run test:browser -- tests/nvidia-browser.spec.ts` under the NVIDIA profile — 2/2 passed. The scripted gateway accepted the actual runtime request shape without visitor credentials, and four or more pinned model requests executed a consented real local peer quote. The upstream inference was intercepted and no NVIDIA request was made.
- `npm run conformance:release -- --local --scripted-only --nvidia` — all five reports PASS, real model check skipped. [Reports](results/release-local-nvidia/).
- Restored the ordinary local profile, rebuilt and ran `npm run test:browser` — nine passed, one NVIDIA-specific test skipped because it requires the explicitly selected gateway profile. That test passed in the separate NVIDIA run above.
- GitHub's two most recent completed runs were successful, including [52821540865](https://github.com/siddi7/relayproof/actions/runs/52821540865). Public Render `/ready` returned PostgreSQL ready, but the deployed manifest still used `openrouter/free`; Render manual redeploy is required to update it.

Remaining work: configure a new private operator credential if desired, enable the gateway and rebuild the three sites with the shared NVIDIA profile, run the approved live checker, and finish the entrant-narrated video. The trusted release gate still requires independently scoped live worker evidence. Current local and public scripted reports do not establish real-model compatibility.

### Pinned INTELLECT-4 Free model, 31 December 2026

The GitHub failure email was rechecked against the actual runs. The only failed run remains 52755495721; the replacement run 52755949359 completed successfully. The public Render readiness and fixture decisions were healthy before the model update. The deployed model on the main and peer networks was `openrouter/free`.

OpenRouter's public catalog returned `prime-intellect/intellect-4:free` with zero prompt and completion prices and tool support. The shared profile is `packages/browser-adapter/openrouter-profile.json`. The generated site entry migrates older OpenRouter tab settings and pins the provider URL and model when a key is applied. The UI provides same-model text and tool diagnostics, with no alternative-model search. The public Blueprint, official real-model preflight, live smoke script and scoped live browser worker use the same profile. The release broker's live context includes the exact pinned model; historical live contexts cannot satisfy it.

The eight local browser tests passed, including a simulated HTTP 502 that never triggered another model, migration of an older automatic router setup and actual browser peer consent/grounding. All 19 core/PostgreSQL tests, typecheck, lint and the official network builds passed. The revised subtitled recording was captured with a controlled failure and same-model tool reply; playback verified at 1440 × 900, 89.64 seconds.

Authenticated inference still requires the entrant's scoped OpenRouter credential. No key is available in the secure local credential file. Public deployment verification for the new model must be recorded after Render has rebuilt all three services.

The pinned model source was published at commit d1909ca81fa3a8a5e2cc5cef4d66f784e9d5588d. [GitHub Actions run 52821540865](https://github.com/siddi7/relayproof/actions/runs/52821540865) completed successfully, including both full browser diagnostics. Local canonical browser probe completed with nine grounded cells, matching artifact digests, 36 intercepted requests and the expected two budget FAIL cells. Isolated OpenRouter-profile generation confirmed the pinned INTELLECT-4 model in all five network definitions. The Render Blueprint schema validated. A final public check still returned HTTP 200 for all five networks with the previous `openrouter/free` model. The existing site is operational, but the new commit requires Blueprint sync and rebuild of the three services; Render account access is unavailable to this session.

### Public deployment verification, 30 December 2026

The entrant supplied Render Blueprint ID `exs-dcqkbbnlk1mc73bh9o90`. The actual [public website](https://relayproof-siddi7-web.onrender.com/) and both peer origins served their expected manifests over HTTPS. The PostgreSQL readiness endpoint returned 200 and ready. The public fixture preview returned v1 ELIGIBLE (10,300,000 paise), v2 BLOCKED (9,500,000 paise) and v3 ELIGIBLE (10,300,000 paise). The public demo mutation was rejected with HTTP 403. Manifest and network CORS were present; the sandbox worker CSP was present.

All five public official checks passed under `npm run conformance:release -- --scripted-only` using the declared HTTPS origins. Raw reports are in [results/release-public](results/release-public/). Three public scripted browser tests passed: approved grounded supplier interaction, declined consent and standalone peer boot. The public landing, replay and video were browser-verified; the video is 84.32 seconds at 1440 × 900, no horizontal overflow at 390px, and no page errors were observed. Screenshots in [public-landing.png](screenshots/public-landing.png) and [public-completed-run.png](screenshots/public-completed-run.png). [Public API evidence](results/public-release-verification.json) includes the actual current fixture and live-policy decisions.

The user's emailed failure corresponds to GitHub Actions run 52755495721 (Chrome sandbox not initialized). The replacement [run 52755949359](https://github.com/siddi7/relayproof/actions/runs/52755949359) remains successful at commit 35c1f100d5ccf4debdddedbb1eedec9a120d948b. No further CI code fix is indicated. No encrypted local OpenRouter conformance key has been configured, and no entrant narration has been supplied. Those remain necessary for the final real-model check and YouTube submission materials.

### Public release preparation, 30 December 2026

The entrant authorized public source and demo publication with a zero-cost constraint and chose Render. The proposed Blueprint defines one free Node service, two static agent sites and one free PostgreSQL instance. Render's published Blueprint schema validated the configuration. Actual deployment domains and resource access remain to be verified.

`scripts/production.ts` serves the built UI and API, blocks unauthenticated fixture writes in production, initializes and refreshes missing/stale fixture evidence, and serves video with byte-range support. It verifies the configured peer origins against the built manifest. The local production browser test returned readiness 200, fixture outcomes ELIGIBLE/BLOCKED/ELIGIBLE, demo write 403, valid artifact CORS, sandbox CSP and a functioning assistant. The official local production page checker returned PASS scripted-only.

The isolated production release profile built all five bundles with `RELAYPROOF_ROUTER_PROFILE=openrouter-free`; all five official local checks returned PASS scripted-only. Results are in `docs/results/release-local/`. Strict typecheck, lint, build and all 19 core/PostgreSQL tests passed. The release checker automation requires actual real-model evidence before returning success in live mode.

The entrant will record the narration using the timed script in [submission-checklist.md](submission-checklist.md). Render account access, a scoped live model key, public URL verification and the public YouTube upload remain pending.

The source is published at [siddi7/relayproof](https://github.com/siddi7/relayproof), public on branch main. The reviewed export excludes the private prompt and agent instruction files, local databases, dependency caches and credentials. The expanded production-profile browser test passed the actual consent and grounded peer interaction using intercepted free-model inference. The first [public CI run](https://github.com/siddi7/relayproof/actions/runs/52755495721) passed installation, build, core tests and the earlier gates, then failed when Playwright's downloaded Chrome could not initialize its sandbox on the Linux runner. CI now selects Ubuntu 24.04's installed Google Chrome for the unmodified checker and browser tools; the rerun must be verified.

The [second public CI run](https://github.com/siddi7/relayproof/actions/runs/52755949359) completed successfully at commit 35c1f100d5ccf4debdddedbb1eedec9a120d948b. It passed the official scripted-only conformance, all browser tests, both full browser diagnostics, benchmark, fixture release checks, audit, typecheck, lint and build. The official checker did not perform real inference. GitHub recognizes the repository as Apache-2.0. The Render connector is available but has not been connected; no public web service has been reported as deployed.

### Free-model gateway recovery and subtitled demo, 30 December 2026

`apps/web/openrouter.tsx` now distinguishes HTTP 502, 503 and 504, corrects the provider URL when configuring an OpenRouter key, and offers bounded recovery. The public catalog must list zero prompt/completion/request prices and tool support. Up to three alternate named free models receive a synthetic tool-call check. Authentication, credit and rate-limit errors stop the search. Apply free model uses the official runtime's save-and-start control. The current free catalog was independently fetched from OpenRouter on this workstation.

`tests/browser.spec.ts` adds a controlled 502 → 503 → successful alternate-model case, verifies the selected model survives reload, and clearly tags intercepted inference as mock. All eight browser tests passed, including five agent automation checks. Typecheck and lint passed. Main-page official scripted-only conformance returned PASS in [check-gateway-recovery.json](results/check-gateway-recovery.json).

`scripts/record-demo.mjs` captures the end-to-end no-key release workflow and controlled gateway recovery with real local browser/peer execution, scripted inference and in-frame captions. [The final recording](relayproof-demo-subtitled.webm) is 1440 × 900, 84.32 seconds, VP9 WebM and silent. [Editable subtitles](relayproof-demo-subtitled.vtt) are included. Playback and the captioned peer-response frame were visually checked in Chrome; the completed-run page includes the video.

No locally configured OpenRouter credential was available to the agent, and the existing desktop browser was inaccessible through the computer-use bridge. Authenticated real-model verification remains pending. The recorded controlled gateway responses and successful recovery must be described as simulated provider responses, with actual local browser and database activity.

### Agent chat and OpenRouter automation, 30 December 2026

Reworked the evidence chat with the existing light/dark palette, compact composer, suggested questions, side-by-side agent activity, responsive layout and model settings disclosure. `apps/web/chat.css`, `src.tsx` and `openrouter.tsx` use the official runtime's composed slots. The connection check uses the free model selected in settings, with an explicit automatic-router selector and separate feedback for missing keys, unavailable endpoints, exhausted free capacity and provider rejection.

The control plane exposes `GET /api/v1/agent/evidence` with the current required checks, evidence IDs, expiry and first failed assertion. The generated main network reads this compact projection and the contract registry. The agent instructions distinguish reported amounts and fixture-versus-live policy results. The official network builder regenerated and checked the artifacts.

`npm run agent:check` automates the targeted browser checks. `npm run agent:live` adds an opt-in free OpenRouter diagnostic using a local credential, an ephemeral browser and a maximum of four completion requests. Its no-key guard was exercised; real inference is pending because OPENROUTER_API_KEY is absent from the environment. The official runtime and its consent implementation remain unchanged.

Results: strict typecheck, lint and Vite build succeeded. All 19 core/PostgreSQL tests and seven browser tests passed, including the OpenRouter scripted free-route setup, positive/negative consent and grounded cross-origin read. The compact evidence endpoint returned v2 fixture BLOCKED with inventory PASS and procurement FAIL (expected 10,300,000 and observed 9,500,000 paise); v3 fixture ELIGIBLE and live BLOCKED. Desktop and mobile chat screenshots are in `docs/screenshots/agent-desktop.png` and `agent-mobile.png`.

The standalone automation command passed 4/4 checks. The unmodified official main-page checker returned PASS under `--local-site --scripted-only` after the chat redesign. Raw result: [check-agent-redesign.json](results/check-agent-redesign.json). The check skipped real-model requests.

### OpenRouter free connection, 30 December 2026

The official browser runtime recognizes OpenRouter keys and offers an OpenRouter sign-in. `apps/web/openrouter.tsx` adds a browser-only connection check to the agent workspace in `apps/web/src.tsx`. The check sends one short synthetic prompt to `https://openrouter.ai/api/v1/chat/completions` using `openrouter/free`. It requires an OpenRouter key and matching destination in the runtime settings, omits cookies, rejects redirects and makes no automatic retry. Its result is diagnostic and stays in the tab.

An unauthenticated GET to the public OpenRouter model catalog from the workstation returned `openrouter/free` and `google/gemma-4-31b-it:free`, both with zero prompt and completion prices and tool support. Typecheck, lint, build and the targeted Playwright test passed. The browser test used a synthetic key and intercepted responses to exercise setup, rate limiting and success. An authenticated live response remains unverified until a key is configured in the browser.

| Milestone | Actual status |
|---|---|
| Environment and upstream | Node 22.23.2, npm 10.9.8, Chrome 159; pinned upstream c1083748806d7c1d84fea06e85142630c39f73cb (Apache-2.0). Portable PostgreSQL 17.12 running on loopback. |
| Agent networks | Five independently built bundles (main, three supplier variants, compliance), reference runtime copied unchanged. Official build/check succeeded without warnings. |
| Registry and database | PostgreSQL migrations 001 and 002, immutable registry/revisions/graph/report records, scoped admin mutations and separate scoped browser jobs. Clean database migration and guarded API integration test passed. |
| Contract core | ABCS JSON Schema, strict validation, integer-paise oracle, four-cell fixture tests, relevant controls, conservative reverse impact, exact-context freshness and provenance policy. |
| CLI release gate | v1 fixture eligible (exit 0); v2 blocked (exit 1), procurement FAIL and inventory PASS; v3 fixture eligible (exit 0). Default live gate blocks (exit 1) because no approved real-model evidence exists. |
| UI | Original dark-first dashboard, dependency graph, contracts, verification, evidence/export, matrix and release center. Desktop and 390px Chrome screenshots saved. |
| Browser worker | Actual controlled cross-origin approved artifact loading and grounded tool receipts. Local canonical 9-cell browser probe completed with 7 PASS/2 FAIL and matching manifest/network digests. Full selected matrix completed twice: v2 29/29 grounded, 23 PASS/6 FAIL cells, both artifact/action hashes matched; v3 29/29 grounded, 29 PASS, both contracts PASS. Two suites made 232 intercepted model requests; no real inference. |
| Official checker | Initial restricted-process scripted checks FAIL P1 on project and official guesthouse reference. Unmodified checker outside process sandbox returned all five site page/file checks PASS, each exit 0 scripted-only; real requests skipped. Peer initial boot issue fixed by correct .mjs MIME type and compact public record panel. |
| Benchmark | 15 fixture cases; four seeded faults FAIL, two INCONCLUSIVE, zero healthy false positives (0/9). Exhaustive 36/narrow 28 executions, same failed contract. |
| Release | Apache-2.0 chosen by user. Local testing only at user's direction. Public HTTPS/hosting, authorization, approved real inference, public checker and Devpost/video publication pending. |

## Commands and observed results

- git clone official public repository; checked pinned SHA.
- npm ci --offline --cache .npm-cache --no-audit --no-fund — 290 packages initially installed; after patched Vitest upgrade the final frozen install installed 272 packages.
- npm run agent:build — official build and check for each bundle; success, no warning after partner-rule correction.
- npm run typecheck / npm run lint / npm run build — exit 0 on current implementation (Vite output in dist/web).
- RELAYPROOF_DB_TEST=1 npm test — 17/17 tests initially passed on real PostgreSQL and on a fresh relayproof_validation database. After adding supplied-browser regression cases and upgrading Vitest, 19/19 passed.
- npm run relayproof -- verify --candidate v1/v2/v3 --mode fixture — jobs persisted; v1/v3 eligible, v2 blocked.
- npm run relayproof -- release check --candidate v1/v2/v3 --mode fixture — exits 0, 1, 0 respectively.
- npm run relayproof -- release check --candidate v3 — exit 1 (live mode default, NOT_TESTED).
- npm audit --json — initially 3 issues (2 critical, 1 moderate) in test dependencies. Upgraded Vitest to 5.1.2; repeated audit exit 0, 0 reported vulnerabilities. Raw results in docs/results/npm-audit*.json.
- npm run benchmark — exit 0, raw fixture results in benchmarks/results/fixture.json.
- npm run test:browser — 4/4 Chrome tests, approved peer grounded result, denial prevents contact, dashboard navigation/export/repair, 390px mobile no-overflow, and standalone peer assistant boot.
- npm run probe — canonical 9 contexts, 36 scripted model requests; authenticated diagnostic stored. npm run probe -- --full and npm run probe -- --full --repair — 29 grounded observations each, 116 intercepted model requests each, correct v2 FAIL/v3 PASS contract outcomes. Both commands exit 0 for successful diagnostic execution; live release remains blocked.
- Official check_partner on main and all four peer URLs — passed after supplying scoped public CORS headers.
- Official conformance/check_site.mjs http://127.0.0.1:4173/ --local-site --scripted-only --chrome <installed Chrome> --json — exit 0, Result PASS scripted-only. All five current pages passed the official scripted-only checker (main, v1, v2, v3, logistics). Raw reports docs/results/check-*.json. Prior failed diagnostic runs are retained.

## Changed files

### Landing page and completed rehearsal, 29 December

The root URL now opens an original glass-layer hero. Selecting a layer reads the corresponding supplier version's fixture decision and observed quote. The current landing preview response is 152 bytes. The full workspace summary was 2,383,287 bytes when measured on the local demonstration database.

**Run full demo** executes three new jobs. **View completed run** opens the saved export in a read-only evidence viewer. The export contains six contract records and 84 fixture cells, with fixture decisions ELIGIBLE, BLOCKED and ELIGIBLE. The saved report remains inspectable when API requests are unavailable. Live gates remain independently evaluated.

Implementation files include `apps/web/landing.tsx`, `landing.css`, `replay.tsx`, `src.tsx`, `styles.css`, `showcase.tsx`, `ui.tsx`, `panels.tsx`, `diagnostics.tsx`, `apps/api/server.ts` and `registry.ts`. The API now associates a verification response with the evidence produced in its transaction. The browser and integration regression checks are in `tests/browser.spec.ts` and `tests/api.test.ts`.

On the updated app, typecheck, lint and production build passed. The PostgreSQL suite and core tests passed 19/19. The six installed-Chrome tests passed, including a fresh landing-to-rehearsal run, export verification against exact evidence IDs, the original browser consent flows, reduced motion, mobile navigation and saved-run access with API calls disabled. The final local main page passed the unmodified official scripted-only checker. CLI checks returned 1 for faulty v2, 0 for repaired v3 under fixture policy and 1 for v3 under the live policy. The benchmark again selected 28 cells against 36 exhaustive cells with the same failing contract.

Review the [captured rehearsal](results/completed-rehearsal.json), [main page conformance report](results/check-landing.json), [desktop landing page](screenshots/landing-desktop.png) and [mobile landing page](screenshots/landing-mobile.png). Local verification used the installed Chrome executable via `CHROME_PATH`. The default Playwright-managed Chromium binary is absent on this workstation.

Root npm workspace and lockfile, strict config and CI workflow; apps/api (migrations, registry, probes, server), apps/web (React UI and official network bundle), apps/supplier-peer and apps/logistics-peer (synthetic read-only peer sites), apps/worker (Playwright probe), packages/contracts, packages/core, packages/browser-adapter, packages/cli, scripts/ (agent bundle generation, localhost servers and Windows launcher), tests/, benchmarks/, README, Apache LICENSE/NOTICE, documentation and recorded screenshots/results.

The local submission footage is a 47.8-second, 1440 × 900 browser recording of a fresh rehearsal, the v2 comparison, the release policies and the completed-run view. The saved-run page includes a native player and the judge guide includes suggested voice-over text. See [walkthrough footage](demo-walkthrough.webm) and [completed-run screenshot](screenshots/completed-run.png).

## Limits and next action

- Local scripted conformance is verified for all five current sites. The official checker explicitly skipped real inference.
- Because the user requested local testing for now, no real model key was configured and no public resource was published. The full live runner path is implemented but requires explicit approval and a scoped provider credential; real-model conformance and release evidence remain unverified.
- Review production HTTPS/CSP, auth/retention and free-access funding once authorized. Public repository, deployment, public checker and human-narrated video still need completion before competition submission. Do not claim full release readiness.



