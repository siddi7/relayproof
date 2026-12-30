CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS networks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 origin text NOT NULL, network_id text NOT NULL, display_name text NOT NULL,
 role text NOT NULL CHECK (role IN ('provider','consumer')), UNIQUE(origin,network_id)
);
CREATE TABLE IF NOT EXISTS network_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), network_id uuid NOT NULL REFERENCES networks(id),
 label text NOT NULL, manifest_digest text NOT NULL, network_digest text NOT NULL, artifact_digest text NOT NULL,
 artifact_path text NOT NULL, observed_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(network_id,label,artifact_digest)
);
CREATE TABLE IF NOT EXISTS contract_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contract_id text NOT NULL, revision integer NOT NULL CHECK(revision>0),
 consumer_version uuid NOT NULL REFERENCES network_versions(id), digest text NOT NULL, document jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(contract_id,revision)
);
CREATE TABLE IF NOT EXISTS graph_snapshots (
 digest text PRIMARY KEY, edges jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS verification_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), candidate uuid NOT NULL REFERENCES network_versions(id),
 mode text NOT NULL CHECK(mode IN ('fixture','live')), status text NOT NULL CHECK(status IN ('RUNNING','SUCCEEDED','FAILED')),
 graph_digest text NOT NULL REFERENCES graph_snapshots(digest), started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
 error text
);
CREATE TABLE IF NOT EXISTS verification_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), job_id uuid NOT NULL REFERENCES verification_jobs(id),
 contract_revision uuid NOT NULL REFERENCES contract_revisions(id), context jsonb NOT NULL, context_digest text NOT NULL,
 verdict text NOT NULL CHECK(verdict IN ('PASS','FAIL','INCONCLUSIVE')), report jsonb NOT NULL,
 report_digest text NOT NULL, provenance text NOT NULL CHECK(provenance IN ('controlled-fixture','trusted-browser','unverified')),
 checked_at timestamptz NOT NULL, expires_at timestamptz NOT NULL CHECK(expires_at>checked_at)
);
CREATE INDEX IF NOT EXISTS verification_lookup ON verification_records(context_digest,checked_at DESC);
CREATE TABLE IF NOT EXISTS release_checks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), candidate uuid NOT NULL REFERENCES network_versions(id),
 policy text NOT NULL, result jsonb NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable RelayProof record'; END; $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['networks','network_versions','contract_revisions','graph_snapshots','verification_records','release_checks'] LOOP
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='immutable_'||t) THEN
   EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_mutation()', 'immutable_'||t,t);
  END IF;
 END LOOP;
END $$;
