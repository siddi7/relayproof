CREATE TABLE browser_probe_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), candidate uuid NOT NULL REFERENCES network_versions(id),
 mode text NOT NULL CHECK (mode IN ('scripted-browser','live-browser')),
 context jsonb NOT NULL, context_digest text NOT NULL,
 status text NOT NULL CHECK (status IN ('RUNNING','SUCCEEDED','FAILED')),
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE browser_probe_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), job_id uuid NOT NULL UNIQUE REFERENCES browser_probe_jobs(id),
 observations jsonb NOT NULL, digest text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER immutable_browser_probe_records BEFORE UPDATE OR DELETE ON browser_probe_records FOR EACH ROW EXECUTE FUNCTION reject_mutation();
