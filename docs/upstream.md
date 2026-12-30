# Upstream provenance

- Repository: https://github.com/cognizant-ai-labs/agentic-web
- Commit: `c1083748806d7c1d84fea06e85142630c39f73cb`, committed 2026-12-28 19:30:40 -0800.
- Observed and cloned on 29 December 2026.
- License: Apache-2.0. The reference runtime upstream README identifies nsdeploy commit `53a787c` (2026-11-11).
- Specification: MVP Profile 0.3, dated 18 November 2026. The organizer README accepts 0.2 and 0.3. [Specification](https://github.com/cognizant-ai-labs/agentic-web/blob/c1083748806d7c1d84fea06e85142630c39f73cb/docs/worldwide_agentic_web_mvp_spec.md)
- Challenge deadline: 11 Jan 2027, 08:00 PST (21:30 IST). [Rules](https://cognizant-agenticweb.devpost.com/rules)

Reviewed the repository, profile, skill, linked-site instructions, templates, reference runtime, examples, official checker and its documentation. `scripts/build-agents.mjs` fetches the pinned checkout if needed, checks its SHA, copies the upstream runtime unchanged into five bundles, and invokes the official builder and --check on each. Application-specific HOCON and manifest sources are generated from the script; generated JSON/discovery/bridge HTML is produced by the official tool.

The profile uses a network URL whose last segment matches the manifest network name. The browser fetches the peer manifest and resolved network after consent, runs the peer's graph in the caller's browser with its selected router, and accesses the peer's public reads through the peer-owned bridge. RelayProof uses the documented `boot` and `registerActions` interfaces. Browser checks use the mounted runtime UI and real network requests; no runtime or checker files are altered.

## Commands
```sh
npm run agent:build
node upstream/agentic-web/skills/agentify-website/scripts/check_partner.mjs http://localhost:4174/v2/supplier_v2 --origin http://127.0.0.1:4173
node upstream/agentic-web/conformance/check_site.mjs http://127.0.0.1:4173/ --local-site --scripted-only
```

All five generated networks pass the official builder and --check. All four peer network URLs and the main network passed check_partner locally. The official page checker initially failed CORS; serving only public artifacts with CORS fixed file checks. Initial restricted-process page runs failed P1 page.runs, including the untouched guesthouse example. Running the same unmodified checker with Chrome outside that sandbox returned PASS (scripted-only) for RelayProof. Standalone peer pages initially failed because .mjs runtime modules were served as application/octet-stream. Correct MIME types and expandable records fixed peer boot. On the final current local artifacts all five site page/file checks returned PASS (scripted-only), each exit 0. The checker explicitly skipped real inference. Raw reports in docs/results retain all actual statuses. Public HTTPS and real-model checks remain pending.

Runtime limitations include truncated previews on consent cards, browser-tab lifetime, and upstream local-host cookie setup behavior. RelayProof uses distinct host names for caller and peers and strips cookies from the application API proxy. All actions are read-only. No peer has a private-context allow rule.


