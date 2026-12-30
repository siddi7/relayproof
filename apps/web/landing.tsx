import {useState} from "react";
import {ArrowRight, ArrowUpRight, Fingerprint, GitBranch, Layers3, Moon, Network, Play, ScanLine, ShieldCheck, Sun} from "lucide-react";
import {money, versionInfo, versionList} from "./ui";
import type {Candidate} from "../../packages/core";

export type FixturePreview = Record<Candidate,{decision:string;totalMinor:number|null}> & {demoWritable?:boolean};
type LandingProps = {
  data: FixturePreview | null;
  busy: boolean;
  theme: "dark" | "light";
  onTheme: () => void;
  onOpen: (tab: string) => void;
  onRun: () => void;
};

function ReleaseViewer({data}: {data: FixturePreview | null}) {
  const [version, setVersion] = useState<Candidate>("v2");
  const gate = data?.[version];
  return <section className="release-viewer" aria-label="Explore supplier versions">
    <div className="viewer-meta"><span><Layers3 size={15}/> Release layers</span><span>Fixture evidence</span></div>
    <div className={'optics optics-' + version} aria-hidden="true">
      <div className="optics-glow"/>
      <div className="optic-stack">
        {versionList.map((v, i) => <div key={v} className={'optic-plate plate-' + i + (v === version ? ' illuminated' : '')}>
          <div className="plate-grid"/><span>{v.toUpperCase()}</span><Fingerprint/>
        </div>)}
      </div>
    </div>
    <div className="viewer-console">
      <div className="version-switch" role="group" aria-label="Preview a supplier version">{versionList.map(v => <button key={v} aria-pressed={v === version} aria-label={'Preview ' + v + ' ' + versionInfo[v].label} onClick={() => setVersion(v)}>{v.toUpperCase()}</button>)}</div>
      <div className="viewer-reading" aria-live="polite"><strong>{versionInfo[version].label}</strong><span>{typeof gate?.totalMinor === "number" ? 'Reported ' + money(gate.totalMinor).replace(/\.00$/, "") : 'Awaiting an observation'}</span><b className={gate?.decision === "ELIGIBLE" ? "eligible" : ""}>{gate?.decision ?? "AWAITING DATA"}</b></div>
    </div>
  </section>;
}

export function Landing({data, busy, theme, onTheme, onOpen, onRun}: LandingProps) {
  const products = [
    {id:"dependencies", title:"Trace the impact", detail:"Follow a supplier change to the consumer contracts that depend on it.", icon:GitBranch, link:"Dependency graph"},
    {id:"verification", title:"Find the regression", detail:"Compare the same quote across two versions and two equivalent prompts.", icon:ScanLine, link:"Verification lab"},
    {id:"release", title:"Decide what ships", detail:"Inspect the exact evidence your CI job uses to accept or block a release.", icon:ShieldCheck, link:"Release center"}
  ];
  return <div className="landing">
    <header className="landing-nav">
      <a className="wordmark" href="#home" aria-label="RelayProof home"><span><Network size={21}/></span>RelayProof</a>
      <nav aria-label="Product navigation">
        <button onClick={() => onOpen("assistant")}>Agent workspace</button>
        <button className="theme-switch" aria-label={'Switch to ' + (theme === "dark" ? "light" : "dark") + ' theme'} onClick={onTheme}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
        <button className="nav-workspace" onClick={() => onOpen("overview")}>Open workspace <ArrowUpRight size={15}/></button>
      </nav>
    </header>
    <section className="product-hero" aria-labelledby="product-heading">
      <div className="hero-proposition">
        <p className="product-category"><i/> Behavioral CI/CD for the Open Agentic Web</p>
        <h1 id="product-heading">Know what <br/><em>breaks</em> before <br/>you ship.</h1>
        <p className="product-summary">A supplier drops a mandatory fee. The quote still looks valid. See which agent contract catches the error and why the release gets blocked.</p>
        <div className="hero-controls"><button className="launch-demo" onClick={data?.demoWritable===false?()=>onOpen("replay"):onRun} disabled={!data || busy}><Play size={15} fill="currentColor"/> {data?.demoWritable===false?"View completed run":"Run full demo"}</button><button className="tour-link" onClick={() => onOpen(data?.demoWritable===false?"overview":"replay")}>{data?.demoWritable===false?"Open workspace":"View completed run"} <ArrowRight size={16}/></button></div>
        <small className="hero-footnote">Synthetic procurement demo · No API key needed</small>
      </div>
      <ReleaseViewer data={data}/>
    </section>
    <section className="product-path" aria-labelledby="path-heading">
      <header><h2 id="path-heading">From change to release.</h2><span>Inside the workspace</span></header>
      <div className="product-cards">{products.map(({id,title,detail,icon:Icon,link}) => <button key={id} className={'product-card path-' + id} onClick={() => onOpen(id)}><Icon size={22}/><h3>{title}</h3><p>{detail}</p><span>{link}<ArrowUpRight size={14}/></span></button>)}</div>
    </section>
  </div>;
}
