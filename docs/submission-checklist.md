# Final submission checklist

Target deadline: 11 January 2027, 21:30 IST. Verify the [official rules](https://cognizant-agenticweb.devpost.com/rules).

## Public deployment

The repository contains a free-tier Render Blueprint (`render.yaml`) for one Node web service, two static peer sites and one PostgreSQL 17 database. The entrant provided Blueprint ID `exs-dcqkbbnlk1mc73bh9o90`. The assigned domains were verified by retrieving their manifests and checking the public deployment.

- [Main public demo](https://relayproof-siddi7-web.onrender.com/)
- [Supplier v1](https://relayproof-siddi7-supplier.onrender.com/v1/) · [v2](https://relayproof-siddi7-supplier.onrender.com/v2/) · [v3](https://relayproof-siddi7-supplier.onrender.com/v3/)
- [Compliance peer](https://relayproof-siddi7-compliance.onrender.com/)
- [Public verification evidence](results/public-release-verification.json) · [Five public scripted checker reports](results/release-public/)

1. The reviewed source is published at [siddi7/relayproof](https://github.com/siddi7/relayproof).
2. Open [Deploy RelayProof on Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fsiddi7%2Frelayproof), sign in, and review all four resources. Confirm that the web service and database are Free, the two peers are static, and the total cost is zero before creating them.
3. Compare Render's actual three HTTPS domains to the shared `relayproof-demo-origins` group. If a hostname differs, update the group and rebuild each service. All artifacts and the API must share the actual origins.
4. Visit the public root and each peer version. The web service starts with current controlled fixture evidence in PostgreSQL, and its public interface opens recorded evidence. The saved rehearsal is historical local evidence, identified as such in the interface.
5. Check the [free-tier limitations](https://render.com/docs/free), particularly the one-minute cold start, 30-day database expiration, included bandwidth and pipeline minutes. Confirm the service remains available through the judging period.

The public production entry point binds the real web service, serves the compiled React site and scoped Fastify API together, supports byte-range video playback, sets artifact CORS and worker/page CSP, and refuses the local-only unauthenticated fixture mutation. Startup and a five-minute check refresh missing or stale controlled-fixture contexts. Valid observed FAIL evidence remains intact.

## Official checker

For NVIDIA NIM, use the [bring-your-own-key setup and NVIDIA conformance instructions](nvidia.md). The optional operator relay is disabled until an operator configures a private key and explicitly enables the service.

Set the three origin variables to the actual assigned HTTPS domains. The production build pins OpenRouter's `prime-intellect/intellect-4:free` profile. Use a locally configured, scoped free-model credential for the official checker. On Windows with installed Chrome, set `CHROME_PATH` to its executable.

```powershell
# Set RELAYPROOF_WEB_ORIGIN, RELAYPROOF_SUPPLIER_ORIGIN and
# RELAYPROOF_LOGISTICS_ORIGIN in the shell before these commands.
npm run conformance:release -- --scripted-only
# Set CONFORMANCE_OPENROUTER_API_KEY privately, then explicitly approve.
$env:RELAYPROOF_LIVE_APPROVED = "1"
npm run conformance:release
```

The command tests all five sites, saves each actual JSON report under `docs/results/release-public`, and requires the real-model check to pass in live mode. Before a real check it verifies that each manifest and network uses the OpenRouter free profile. The official checker makes a single real request per site. This confirms protocol and model compatibility; the full trusted live release evidence policy is evaluated separately.

On Windows, `powershell -ExecutionPolicy Bypass -File scripts/set-conformance-key.ps1` prompts for a masked OpenRouter key and stores it encrypted with Windows DPAPI under the ignored `.local` directory. Run `scripts/check-public.ps1` under the same Windows account with the actual `-WebOrigin`, `-SupplierOrigin` and `-ComplianceOrigin` values. The checker uses the decrypted credential in the process environment and clears it on exit. No key is committed or printed.

## Your 90-second narration

Play the [subtitled recording](relayproof-demo-subtitled.webm) while recording your voice. The script below follows its actual sequence and can be read naturally. The [editable captions](relayproof-demo-subtitled.vtt) provide exact timings.

| Time | Entrant narration |
|---|---|
| 0:00–0:11 | I'm presenting RelayProof, behavioral CI/CD for the Open Agentic Web. Here a supplier drops an eight-thousand-rupee fee, while its published network definition remains identical. |
| 0:11–0:29 | I run the same contracts against three supplier versions. Each job saves actual evidence in PostgreSQL. The baseline is eligible, the faulty release is blocked, and the repair is eligible. |
| 0:29–0:41 | Both prompt wordings reveal the same wrong approval. The independent oracle expects one lakh three thousand rupees, above budget. Every assertion has evidence. |
| 0:41–0:54 | Dependency analysis selects procurement and inventory and leaves unrelated compliance outside the update. The fixture gate accepts the repair. The live policy requires separate evidence. |
| 0:54–1:13 | The official browser runtime supports approved external agents. This controlled simulation shows a gateway failure, then tests tool calling on the same pinned INTELLECT-4 Free model. |
| 1:13–1:30 | The browser requests consent before contacting the supplier. The tool returns actual local synthetic facts. Scripted inference is labelled throughout. Review the completed run to see the original decisions and evidence. |

Record the audio as a WAV or M4A file. Once the entrant's recording is available, combine it with the browser video, review the synchronized narration and subtitles, upload the final video publicly to YouTube and record its actual URL. Keep the recording under two minutes.

## Submission materials

- [x] Actual public main website URL
- [x] Five public scripted conformance reports
- [ ] Five public real-model checks
- [ ] Public YouTube URL with the entrant narrating
- [ ] Verify free judging access and availability through the end of judging
- [ ] Review [Devpost description](devpost-draft.md) and update its status and links
- [ ] Include the [landing screenshot](screenshots/landing-desktop.png), [completed-run screenshot](screenshots/completed-run.png) and [agent screenshot](screenshots/agent-desktop.png)
- [x] Confirm public source repository URL and license
- [ ] Submit the completed entry only with the entrant's authorization
