import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const envPath = path.join(root, ".env.local");
const schemaPath = path.join(root, "supabase", "schema.sql");

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const out = {};
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    out[key] = val;
  }
  return out;
}

const fileEnv = loadEnvFile(envPath);
const dbUrl =
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  fileEnv.DATABASE_URL ||
  fileEnv.SUPABASE_DB_URL;

if (!dbUrl) {
  console.error(
    [
      "Missing DATABASE_URL in .env.local.",
      "To push supabase/schema.sql with `npm run db:push`:",
      "1. Open Supabase Dashboard -> Project Settings -> Database -> Connection string (URI).",
      "2. Add DATABASE_URL=<your-postgres-uri> to .env.local",
      "3. Re-run: npm run db:push",
    ].join("\n")
  );
  process.exit(1);
}

const psqlCandidates = [
  "psql",
  "C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe",
  "C:\\Program Files\\PostgreSQL\\16\\bin\\psql.exe",
];

const psqlBin =
  psqlCandidates.find((c) => c === "psql" || existsSync(c)) ?? "psql";

console.log(`Pushing ${schemaPath} to Supabase Postgres...`);
execFileSync(psqlBin, [dbUrl, "-v", "ON_ERROR_STOP=1", "-f", schemaPath], {
  stdio: "inherit",
});
console.log("Database schema and seed data applied successfully.");
