import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), '.env.local');
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN?.trim();

  if (!supabaseUrl) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL in .env.local.');
    process.exit(1);
  }

  let projectRef = '';
  try {
    const hostname = new URL(supabaseUrl).hostname;
    projectRef = hostname.split('.')[0] ?? '';
  } catch {
    console.error('Invalid NEXT_PUBLIC_SUPABASE_URL format.');
    process.exit(1);
  }

  if (!accessToken) {
    console.error(
      [
        'SUPABASE_ACCESS_TOKEN is not set in .env.local.',
        'To run migrations automatically:',
        '1. Create a token at https://supabase.com/dashboard/account/tokens',
        '2. Add SUPABASE_ACCESS_TOKEN=sbp_... to .env.local',
        '3. Re-run: npm run db:push',
      ].join('\n')
    );
    process.exit(1);
  }

  const migrationsDir = resolve(process.cwd(), 'supabase/migrations');
  const files = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const query = readFileSync(resolve(migrationsDir, file), 'utf8');
    const res = await fetch(
      `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      }
    );

    const text = await res.text();
    if (!res.ok) {
      console.error(`Migration ${file} failed (${res.status}): ${text}`);
      process.exit(1);
    }
    console.log(`Applied ${file}`);
  }

  console.log(
    `All migrations applied successfully to Supabase project "${projectRef}".`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
