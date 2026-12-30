import pg from "pg";
export const pool = new pg.Pool({
  connectionString:process.env.DATABASE_URL ?? "postgresql://relayproof:relayproof_dev@127.0.0.1:54329/relayproof",
  max:8, connectionTimeoutMillis:3000, statement_timeout:10000
});
