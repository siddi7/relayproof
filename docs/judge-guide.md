# Judge guide and video plan

## Local judge walkthrough

Open the [local landing page](http://127.0.0.1:4173/) after starting the project. The [completed run](http://127.0.0.1:4173/#replay) is the fastest way to inspect a recorded example.

Public reviewers can open the [hosted completed run](https://relayproof-siddi7-web.onrender.com/#replay) without an API key. For live inference, bring your own OpenRouter credential or follow the [private NVIDIA NIM local gateway setup](nvidia.md). The optional operator-funded NVIDIA allowance stays disabled until the operator configures it privately.

1. Choose **Run full demo** to create three fresh verification jobs. Use **Presentation mode** to expand the results.
2. Read the fixture decisions from left to right. The baseline is eligible, the candidate is blocked, and the repair is eligible. Inventory passes in all three.
3. Choose **Inspect v2**. Compare the independently expected INR 103,000 with the supplier's INR 95,000. Change the scenario to inspect the budget-equality control.
4. Return to **Release rehearsal** and choose **Export rehearsal** to retain the exact job IDs and evidence. **Release Center** shows the current fixture and live policies.
5. In **Verification Lab**, inspect separate browser probe results and artifact digests. **Agent workspace** opens the official runtime for approved live use.

## Human-narrated video outline (target 1:55)

The [updated 90-second demonstration with burned-in subtitles](relayproof-demo-subtitled.webm) includes the landing page, fresh fixture rehearsal, four-cell comparison, assertions, dependency graph, release center, a controlled gateway failure and same-model INTELLECT-4 tool-call check, approved local browser peer call and saved evidence. [WebVTT captions](relayproof-demo-subtitled.vtt) are provided for narration and editing. The gateway and inference responses are scripted in this capture, while browser execution, tool calls and PostgreSQL jobs are actual local actions.

The [local recording](demo-walkthrough.webm) contains 47.8 seconds of actual browser footage at 1440 × 900. It is silent and can be used for the entrant's voice-over. The following narration matches that shorter cut.

> A supplier can keep its interface and still break your buying workflow. Here, an eight-thousand-rupee fee disappears from an otherwise valid quote. RelayProof checks what that change means for the agents that depend on it.
>
> I'm running the same consumer contracts against three supplier versions. The baseline passes. The changed supplier fails procurement while inventory still passes. Restoring the fee makes the repaired version eligible again.
>
> Look at the two wordings. The baseline rejects a quote over budget. The candidate approves it both times. Each decision links to the assertion, the observed amount and the original verification job.
>
> These are synthetic fixture results. The live release policy requires its own evidence. You can open this completed run and inspect all three decisions yourself.

For a longer cut that also demonstrates the CLI and browser worker, use the outline below.

| Time | On-screen action and narration |
|---|---|
| 0:00–0:12 | Open the landing page. Explain how an omitted fee can turn an over-budget rejection into an approval. |
| 0:12–0:25 | Show immutable supplier versions, consumer contracts and the dependency graph. |
| 0:25–0:47 | Run v1 fixture, explain the independent integer-paise budget oracle. |
| 0:47–1:10 | Run v2; show the omission, inventory pass, and unrelated compliance. |
| 1:10–1:30 | Demonstrate actual CLI gate exit 1 and repaired v3 exit 0. |
| 1:30–1:48 | Show approved browser diagnostic and actual benchmark counts, including 36 versus 28 executions. |
| 1:48–1:55 | Show verified project links when available and explain the fixture/live distinction. |

Use the human entrant's own voice and actual browser recording. Do not upload until public deployment, final conformance and judging access have been verified. The recording is local. Public hosting and the entrant-narrated YouTube upload are pending.
