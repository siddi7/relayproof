import {readFile,readdir} from "node:fs/promises";
import {pool} from "./db";
export async function migrate(){
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations(version text PRIMARY KEY, applied_at timestamptz DEFAULT now())");
  const files=(await readdir(new URL("migrations/",import.meta.url))).filter(name=>/^\d+_[a-z_]+\.sql$/.test(name)).sort();
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(273881)");
    for(const file of files){
      const version=file.replace(/\.sql$/,"");
      const exists=await client.query("SELECT version FROM schema_migrations WHERE version=$1",[version]);
      if(!exists.rowCount){
        const sql=(await readFile(new URL("migrations/"+file,import.meta.url),"utf8")).replace(/^\uFEFF/,"");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations(version) VALUES($1)",[version]);
      }
    }
    await client.query("COMMIT");
  }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
}
if(process.argv[1]?.endsWith("migrate.ts")) {
  try{await migrate();console.log("PostgreSQL migrations applied");}finally{await pool.end();}
}
