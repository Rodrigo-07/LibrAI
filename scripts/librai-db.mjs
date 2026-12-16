// Desde a raiz, node scripts/librai-db.mjs -f arquivo.sql
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
const config = parseEnv(readFileSync(".env", "utf8"));
const u = new URL(config.SUPABASE_DB_URL || config.SUPABASE_URL);
const host = new URL(config.VITE_SUPABASE_URL).hostname;
if (
  !host.endsWith(".supabase.co") ||
  !(
    u.hostname === "db." + host ||
    (u.hostname.endsWith(".pooler.supabase.com") &&
      u.username === "postgres." + host.split(".")[0])
  )
)
  throw Error("Verifique o projeto de destino");
const result = spawnSync(
  "psql",
  ["-X", "-w", "-v", "ON_ERROR_STOP=1", ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      PGHOST: u.hostname,
      PGUSER: decodeURIComponent(u.username),
      PGPASSWORD: decodeURIComponent(u.password),
      PGPORT: u.port || "5432",
      PGDATABASE: u.pathname.slice(1),
      PGSSLMODE: "require",
      PGCONNECT_TIMEOUT: "12",
      PGCLIENTENCODING: "UTF8",
    },
  },
);
process.exitCode = result.status ?? 1;
