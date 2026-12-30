import {describe,it,expect,beforeAll,afterAll} from "vitest";
import {buildApi} from "../apps/api/server";
import {pool} from "../apps/api/db";
const enabled=process.env.RELAYPROOF_DB_TEST==="1";
describe.skipIf(!enabled)("PostgreSQL control plane",()=>{
  let api:Awaited<ReturnType<typeof buildApi>>;
  const token="integration-only-token";
  beforeAll(async()=>{process.env.RELAYPROOF_TOKEN=token;api=await buildApi();await api.app.ready();},30000);
  afterAll(async()=>{await api?.app.close();await pool.end();});
  it("readiness and authenticated fixture verification with immutable evidence",async()=>{
    expect((await api.app.inject("/ready")).statusCode).toBe(200);
    expect((await api.app.inject("/nim/v1/status")).json()).toMatchObject({model:"moonshotai/kimi-k3.1-pro"});
    const unauthorized=await api.app.inject({method:"POST",url:"/api/v1/verifications",payload:{candidate:"v2"}});
    expect(unauthorized.statusCode).toBe(401);
    const untrustedRunner=await api.app.inject({method:"POST",url:"/api/v1/runner/jobs",headers:{authorization:"Bearer "+token},payload:{candidate:"v2",mode:"scripted-browser"}});expect(untrustedRunner.statusCode).toBe(401);
    const registered=await api.app.inject({method:"POST",url:"/api/v1/networks",headers:{authorization:"Bearer "+token},payload:{knownNetwork:"v2"}});expect(registered.statusCode).toBe(201);expect(registered.json().id).toBe(api.registry.versions.v2?.id);
    const invalid=await api.app.inject({method:"POST",url:"/api/v1/verifications",headers:{authorization:"Bearer "+token},payload:{candidate:"v2",verdict:"PASS"}});
    expect(invalid.statusCode).toBe(400);
    for(const candidate of ["v1","v2","v3"]){
      const result=await api.app.inject({method:"POST",url:"/api/v1/verifications",headers:{authorization:"Bearer "+token},payload:{candidate}});
      expect(result.statusCode).toBe(200);
      const body=result.json();
      expect(body.gate.decision).toBe(candidate==="v2"?"BLOCKED":"ELIGIBLE");
      const linked=await pool.query<{id:string}>("SELECT id FROM verification_records WHERE job_id=$1",[body.jobId]); expect(linked.rows.map(r=>r.id).sort()).toEqual(body.gate.checks.map((c:{evidenceId:string})=>c.evidenceId).sort());
      expect(body.gate.checks.find((c:{contractId:string})=>c.contractId==="inventory-availability").status).toBe("PASS");
    }
    const live=await api.app.inject({method:"POST",url:"/api/v1/release/check",payload:{candidate:"v3"}});
    expect(live.json().decision).toBe("BLOCKED");
    const agentEvidence=(await api.app.inject("/api/v1/agent/evidence")).json();
    expect(agentEvidence.releases).toHaveLength(6);
    const faulty=agentEvidence.releases.find((row:{candidate:string;mode:string})=>row.candidate==="v2"&&row.mode==="fixture");
    expect(faulty.decision).toBe("BLOCKED");
    const procurement=faulty.checks.find((row:{contractId:string})=>row.contractId==="procurement-budget");
    expect(procurement.status).toBe("FAIL");
    expect(procurement.firstFailure).toBeTruthy();
    expect(agentEvidence.releases.find((row:{candidate:string;mode:string})=>row.candidate==="v3"&&row.mode==="live").decision).toBe("BLOCKED");
    const evidence=(await api.app.inject("/api/v1/compatibility")).json().records[0];
    expect((await api.app.inject("/api/v1/verifications/"+evidence.id+"/trace")).statusCode).toBe(200);
    await expect(pool.query("UPDATE verification_records SET verdict='PASS' WHERE id=$1",[evidence.id])).rejects.toThrow("Immutable");
  });
});


