# NVIDIA NIM · bring your own key

RelayProof supports the pinned `moonshotai/kimi-k3.1-pro` model on the NVIDIA-hosted Chat Completions API. The browser retains the official Open Agentic Web runtime, consent cards, action execution and tool receipts. A small gateway is required because the NVIDIA endpoint does not advertise browser CORS permission for our site origins.

## Reviewers and local users

The [public demonstration](https://relayproof-siddi7-web.onrender.com/#replay) requires no key. For live OpenRouter inference, supply your own OpenRouter key in Agent workspace → Model settings. To use NVIDIA, obtain your own key from [NVIDIA Build](https://build.nvidia.com/settings/api-keys) and run the following local setup. Never send NVIDIA keys through the public RelayProof website, chat, screenshots, GitHub or issue reports.

1. Clone the repository, install Node.js 22.12+ and run `npm ci`.
2. Start PostgreSQL with `docker compose up -d postgres`.
3. In your own editor, create a private file outside the repository, `~/.config/nvidia/agent.env` (on Windows, under your user profile). Give it access only to your user. Keep exactly one entry and replace the placeholder in the editor:

   ```dotenv
   NVIDIA_API_KEY='<YOUR_API_KEY>'
   ```

4. On Windows PowerShell, launch the local runtime using the private file:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts/start-nvidia-local.ps1
   ```

   On macOS or Linux, build without the key first, then load the private file into your local process environment:

   ```sh
   export RELAYPROOF_ROUTER_PROFILE=nvidia-nim
   npm run agent:build
   chmod 600 ~/.config/nvidia/agent.env
   set +x
   set -a
   . ~/.config/nvidia/agent.env
   set +a
   export RELAYPROOF_NVIDIA_RELAY_ENABLED=1
   export RELAYPROOF_NVIDIA_DAILY_LIMIT=30
   npm run dev
   ```

5. Visit [Agent workspace](http://127.0.0.1:4173/#assistant), open Model settings and choose **Check NVIDIA status**. When your gateway is available, choose **Use NVIDIA demo** if an older BYOK setup is active, then ask to list the synthetic contracts or inspect the supplier v2 quote. Approve a peer request only when you intend to contact the named synthetic peer.

The key is loaded by your own local gateway. The website uses the reference runtime's publisher-funded profile and sends no visitor credential to that gateway. The local relay is intended for synthetic prototype requests under the NVIDIA Developer Program; check your account's allowance and current terms before using it. [Model and API details](https://build.nvidia.com/moonshotai/kimi-k3_1-pro)

## Optional public operator relay

The public Render Blueprint defaults to OpenRouter and the NVIDIA relay is disabled. To switch after an operator has configured a private replacement key, use the Render web service's private Environment settings to set `NVIDIA_API_KEY`, `RELAYPROOF_NVIDIA_RELAY_ENABLED=1` and `RELAYPROOF_NVIDIA_DAILY_LIMIT=30`. Set `RELAYPROOF_ROUTER_PROFILE=nvidia-nim` in the shared origin environment group and rebuild all three services from the same revision. Never add a real key to the Blueprint or to the peer static service environments. Disable the relay again by setting the enable flag to `0`.

The gateway enforces a PostgreSQL-backed UTC daily allowance of 30 requests by default (maximum 60), one concurrent upstream request, 48 KiB request body, 32 text messages, approved function names, 1,024 completion tokens, a 60-second upstream deadline, exact NVIDIA destination and exact pinned model. It rejects visitor Authorization headers, rejects unconfigured browser origins and makes no automatic retries or model substitutions. The global budget caps consumption but an origin header is not authentication and tool allowlisting cannot establish that arbitrary text is synthetic. The public allowance is shared and may be exhausted. Never enter private information in a demonstration prompt.

## Verification

The ordinary CI suite uses no model credentials. The NVIDIA profile also has a scripted browser test for keyless requests, approved cross-origin quote grounding and gateway request compatibility. Its results are diagnostics. The existing trusted live release policy still requires its separately scoped worker evidence and remains blocked without that evidence.

After personally configuring and enabling your key, explicitly approve bounded live conformance and run the unchanged upstream checker via the release wrapper. Set the three site origins to the deployment being tested (use `--local` for loopback):

```powershell
$env:RELAYPROOF_WEB_ORIGIN='http://127.0.0.1:4173'
$env:RELAYPROOF_SUPPLIER_ORIGIN='http://localhost:4174'
$env:RELAYPROOF_LOGISTICS_ORIGIN='http://localhost:4175'
$env:RELAYPROOF_LIVE_APPROVED='1'
npm run conformance:release -- --local --nvidia
```

The checker first verifies the gateway's availability and live model declarations. Live NVIDIA results are still pending until a replacement credential is configured and the real service returns a successful response.
