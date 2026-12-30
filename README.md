# RelayProof

**Verify the behavior of agents you depend on.**

**[Try the live RelayProof demo](https://relayproof-siddi7-web.onrender.com/)** · [Completed run and subtitled walkthrough](https://relayproof-siddi7-web.onrender.com/#replay) · [Passing CI run](https://github.com/siddi7/relayproof/actions/runs/52821540865)

RelayProof is a research prototype for dependency-aware behavioral CI/CD on the Open Agentic Web. A provider can preserve a valid manifest and tool schema while changing its business behavior. RelayProof registers immutable artifacts, selects affected consumer contracts, evaluates version × wording pairs against independent deterministic oracles, and returns an evidence-backed release decision.

![Public RelayProof landing page with versioned supplier evidence](docs/screenshots/public-landing.png)

All procurement, inventory and certification data is synthetic. The demonstration controls a participating consumer's adoption of a provider version.

The public read-only demo runs on Render with PostgreSQL. Its current fixture decisions and recorded rehearsal are accessible without a model key. All five deployed sites passed the official scripted-only check. The browser runtime supports OpenRouter through its free-model selection; authenticated real-model conformance remains pending. [Public verification report](docs/results/public-release-verification.json) · [Official checker reports](docs/results/release-public/)

## Try the local demonstration

For public release preparation, see the [submission checklist](docs/submission-checklist.md), including the Render Blueprint, production server, official conformance automation and entrant narration script.

[Deploy RelayProof on Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fsiddi7%2Frelayproof) opens the proposed free-service Blueprint for account review.

Requirements: Node.js 22.12+, Git, PostgreSQL 17 (Docker Compose is the portable default), and Chromium for browser checks.

```sh
npm ci
npm run agent:build
docker compose up -d postgres
npm run migrate
npm run dev
```

Open the [landing page](http://127.0.0.1:4173/) and choose **Run full demo**. RelayProof runs v1, v2 and v3 against the affected contracts and saves each job in PostgreSQL. Select **Inspect v2** to see the failed budget check across both prompt wordings. **Export rehearsal** downloads the evidence for those three jobs.

The [completed run](http://127.0.0.1:4173/#replay) opens a captured rehearsal immediately, including its original job IDs, observations and assertions. The production web build includes this report for read-only review. The [workspace](http://127.0.0.1:4173/#overview) shows the current release gates. Both fixture experiences work without a model key.

- v1 baseline: INR 95,000 equipment + INR 8,000 mandatory fee = INR 103,000. Budget INR 100,000, so REJECT. Eligible under the fixture policy.
- v2 deliberately omits the fee in its reported total. Procurement blocks, inventory executes and passes, compliance is unrelated.
- v3 restores the arithmetic and becomes eligible after fresh verification.

Separately published local peer networks:
- [Northstar Supply v1](http://localhost:4174/v1/) · [v2](http://localhost:4174/v2/) · [v3](http://localhost:4174/v3/)
- [Meridian Compliance](http://localhost:4175/)
- [RelayProof manifest](http://127.0.0.1:4173/agent-manifest.json)

The browser runtime is the pinned upstream OAW Profile 0.3 reference. In Agent workspace, the visitor can configure an approved router key via the runtime's AI model settings and consent to each peer request. The local scripted worker uses an intercepted model endpoint and actual browser peer execution, and does not make live inference requests.

### Bring your own model key

The completed demo and fixture release gates require no API key. Reviewers who want live inference must supply their own provider credential privately. For NVIDIA NIM (`moonshotai/kimi-k3.1-pro`), follow the [NVIDIA bring-your-own-key setup](docs/nvidia.md) to run your own local gateway. The optional public operator gateway is disabled by default. The existing browser-direct OpenRouter setup remains available.

### OpenRouter and agent automation

Open [Agent workspace](http://127.0.0.1:4173/#assistant), select **Model settings**, and connect OpenRouter or enter an OpenRouter key in the runtime's password field. RelayProof pins `prime-intellect/intellect-4:free` for OpenRouter. Select **Test free connection** or **Test tool calling**, then **Apply INTELLECT-4**. The previous OpenRouter setup in the current browser tab is migrated to the pinned model. A gateway or rate-limit failure is reported directly; retry the same model when the provider is available. [Model details](https://openrouter.ai/prime-intellect/intellect-4:free)

Use **Explain the v2 gate** or **List contracts** to ask the assistant about current evidence. The supplier prompt opens the runtime's peer-consent card before contact.

```sh
npm run agent:check
# With OPENROUTER_API_KEY configured privately in your local environment:
npm run agent:live
```

The first command automates the browser's setup, simulated free-provider errors, approved peer execution, declined consent and standalone runtime loading. The second executes a bounded real INTELLECT-4 Free diagnostic of the local contract-list tool, with at most four completion attempts and an ephemeral browser context. It reports status and whether the tool grounded the response. It needs a locally configured credential and never writes a release verification. On Windows, set `CHROME_PATH` to an installed Chrome executable if Playwright Chromium is absent.

The [subtitled browser walkthrough](docs/relayproof-demo-subtitled.webm) shows the fixture release sequence, current assertions, dependency graph, and controlled gateway and consent flow. The recording includes explicit scripted-inference captions. Separate [WebVTT subtitles](docs/relayproof-demo-subtitled.vtt) are available for editing.

### CI gate

Set a scoped, randomly generated local `RELAYPROOF_TOKEN` in the API process and the CLI process. Read-only requests require no token. Keep the token out of source and screenshots.

```sh
npm run relayproof -- contract validate packages/contracts/examples/procurement-budget.json
npm run relayproof -- impact --candidate v2
npm run relayproof -- verify --candidate v2 --mode fixture
npm run relayproof -- release check --candidate v2 --mode fixture
# exit 1: BLOCKED
npm run relayproof -- verify --candidate v3 --mode fixture
npm run relayproof -- release check --candidate v3 --mode fixture
# exit 0: ELIGIBLE
```

Without explicit `--mode fixture`, the release check uses live policy and blocks when trusted live coverage is missing. Evidence records include immutable artifact IDs, contract and dependency digests, graph snapshot, runtime and fixture digests, timestamps and provenance.

### Tests and reproducibility

```sh
npm run typecheck
npm run lint
npm test
npm run build
# With the PostgreSQL database available:
RELAYPROOF_DB_TEST=1 npm test
npx playwright install chromium
# Start npm run dev in another terminal:
npm run test:browser
npm run probe
npm run benchmark
```

On the current Windows workstation, `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1 -StartPortableDatabase` can restart the initialized local portable PostgreSQL and launch the app. For Windows PowerShell use `$env:RELAYPROOF_DB_TEST="1"`. An installed Chrome can be selected by setting `CHROME_PATH` to its executable. The database integration test is explicitly skipped when `RELAYPROOF_DB_TEST` is absent. The browser worker emits sanitized diagnostic results. Run `npm run probe -- --full` for the full selected supplier scenario matrix. With a separate `RELAYPROOF_RUNNER_TOKEN` configured in both API and worker, the results are persisted and validated against the scoped job and actual artifact digests.

## Architecture

```mermaid
flowchart LR
  D[React dashboard] --> A[Fastify control plane]
  C[CLI / CI] --> A
  A --> P[(PostgreSQL)]
  A --> E[Pure contract evaluator]
  B[Browser runtime on RelayProof] -->|approved peer composition| S[Supplier v1/v2/v3]
  B -->|approved peer composition| L[Compliance]
  B -->|visitor-selected key| R[Inference router]
  W[Isolated Playwright worker] --> B
  W -->|scoped sanitized diagnostic| A
```

Source layout: `apps/web`, `apps/api`, `apps/worker`, `apps/supplier-peer`, `apps/logistics-peer`, `packages/contracts`, `packages/core`, `packages/browser-adapter`, `packages/cli`.

## Actual evaluation

The deterministic benchmark contains 15 synthetic cases, including six seeded fault cases and nine healthy controls. Four faults produce FAIL and two produce INCONCLUSIVE; all six block under required evidence policy. Zero of nine healthy cases fail. On the declared graph, exhaustive execution performs 36 cells and selective execution performs 28, detecting the same one failed contract in this controlled candidate experiment. The unknown-edge control expands to all three contracts. These are fixture measurements.

Two full browser suites ran across both peer origins using scripted inference. Each covered 29 fresh contexts with matching manifest, network and action-module digests. The v2 suite had 23 passing cells and six failing quote cells; both contract reports came from actual browser observations (inventory PASS, procurement FAIL). The v3 suite passed all 29 cells and both contract reports. These 58 contexts used 232 intercepted model requests. Since inference was scripted, none satisfy the live gate.

See [evaluation](docs/evaluation.md), [status](docs/status.md), [upstream](docs/upstream.md), [architecture](docs/architecture.md), [API](docs/api.md), [contracts](docs/contracts.md), [deployment](docs/deploy.md), [threat model](docs/threat-model.md), [research](docs/research.md), [judge guide](docs/judge-guide.md).

**Release status:** public demonstration and source available. The unmodified official scripted-only checker passed all five deployed site page/file checks. Authenticated real-model conformance and the entrant-narrated competition video remain pending.

Apache-2.0. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [SECURITY](SECURITY.md).




