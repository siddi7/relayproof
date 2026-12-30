import {useEffect, useState} from "react";
import {Download, FileCheck2} from "lucide-react";
import type {Candidate} from "../../packages/core";
import {AssertionsTable, FourCellPanel} from "./panels";
import {StageCards, emptyRehearsal} from "./showcase";
import {contractTitles, dateLabel, type RunResult} from "./ui";

const reportUrl = new URL("../../docs/results/completed-rehearsal.json", import.meta.url).href;
const walkthroughUrl = new URL("../../docs/relayproof-demo-subtitled.webm", import.meta.url).href;
type ExportedRun = {exportedAt: string; stages: RunResult[]};

export function CompletedRun() {
  const [run, setRun] = useState<ExportedRun>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState<Candidate>("v2");
  const [contract, setContract] = useState("procurement-budget");
  useEffect(() => {
    const controller = new AbortController();
    async function readReport() {
      try {
        const response = await fetch(reportUrl, {signal:controller.signal});
        if (!response.ok) throw Error("Report unavailable");
        setRun(await response.json() as ExportedRun);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void readReport();
    return () => controller.abort();
  }, []);
  if (!run) return <p role="status" className="panel">{failed ? "The saved report could not be opened. Reload this page to retry." : "Opening the saved fixture evidence…"}</p>;
  const stages = emptyRehearsal();
  for (const result of run.stages) stages[result.candidate] = {status:"complete", result};
  const records = stages[version].result?.records ?? [];
  const record = records.find(item => item.context.contractId === contract) ?? records[0];
  function inspect(v: Candidate) {
    setVersion(v);
    document.getElementById("saved-evidence")?.scrollIntoView({block:"start"});
  }
  return <div className="view">
    <section className="panel"><div className="panel-head"><div><h2>Recorded fixture decisions</h2><p>Captured {dateLabel(run.exportedAt)}. Each decision below applies to the evidence recorded at that time.</p></div><a className="secondary" href={reportUrl} download="relayproof-completed-run.json"><Download size={16}/> Download run</a></div></section>
    <StageCards stages={stages} active={version} onSelect={inspect}/>
    <details className="panel saved-footage"><summary>Watch the full browser walkthrough</summary><p>Subtitled local recording of a fresh fixture run, the release decisions, and a controlled gateway-recovery and browser-consent demonstration using scripted inference.</p><video controls playsInline preload="none" aria-label="RelayProof subtitled browser walkthrough" src={walkthroughUrl}/></details>
    <section className="panel" id="saved-evidence"><div className="panel-head"><div><h2>{version.toUpperCase()} evidence</h2><p>Job {stages[version].result?.jobId}</p></div><FileCheck2 size={20}/></div>
      <label className="select-label">Consumer contract<select aria-label="Consumer contract" value={record?.context.contractId ?? ""} onChange={e=>setContract(e.target.value)}>{records.map(r=><option key={r.id} value={r.context.contractId}>{contractTitles[r.context.contractId] ?? r.context.contractId}</option>)}</select></label>
    </section>
    <FourCellPanel key={record?.id} record={record} onEvidence={()=>document.getElementById("saved-assertions")?.scrollIntoView()}/>
    {record && <section className="panel" id="saved-assertions"><h2>Recorded assertions</h2><AssertionsTable key={record.id} record={record}/></section>}
  </div>;
}
