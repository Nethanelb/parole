/**
 * `pnpm reports:deploy` (S23b): puts the report inbox on Supabase. Run it on the parents' PC.
 *   1. the table (`supabase/migrations/*.sql`, through the Management API's SQL endpoint);
 *   2. secrets, when asked:
 *        --key-from-env  PAROLE_REPORT_KEY from `tools/report-reader/.env` (the key the app's
 *                        public key belongs to: reports already saved open with it)
 *        --new-key       a new key pair: the private key goes only into the secret, the public
 *                        key into `apps/child/src/report/publicKey.json` (commit it)
 *        --reader-token  PAROLE_READER_TOKEN: made once and kept in `tools/report-reader/.env`
 *   3. both edge functions, bundled by esbuild, deployed with the Supabase CLI (`npx supabase`).
 * Needs SUPABASE_ACCESS_TOKEN (supabase.com → Account → Access Tokens). Secrets never print.
 */
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateKeys } from '@parole/sealed';
import { bundleAll, FUNCTIONS } from './build';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SERVER_JSON = join(ROOT, 'apps/child/src/report/server.json');
const PUBLIC_KEY = join(ROOT, 'apps/child/src/report/publicKey.json');
const READER_ENV = join(ROOT, 'tools/report-reader/.env');
const MIGRATIONS = join(ROOT, 'supabase/migrations');

function envValue(name: string): string | undefined {
  try {
    const line = readFileSync(READER_ENV, 'utf8')
      .split('\n')
      .find((l) => l.startsWith(`${name}=`));
    return line?.slice(name.length + 1).trim() || undefined;
  } catch {
    return undefined;
  }
}

const { url } = JSON.parse(readFileSync(SERVER_JSON, 'utf8')) as { url: string | null };
const ref = url ? new URL(url).hostname.split('.')[0] : undefined;
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !token) {
  console.error(
    !ref
      ? 'Set "url" in apps/child/src/report/server.json first.'
      : 'Set SUPABASE_ACCESS_TOKEN (supabase.com → Account → Access Tokens).',
  );
  process.exit(1);
}
const args = new Set(process.argv.slice(2));

// 1. The table.
for (const file of readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort()) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: readFileSync(join(MIGRATIONS, file), 'utf8') }),
  });
  if (!res.ok) {
    console.error(`migration ${file}: ${res.status} ${await res.text()}`);
    console.error("Paste the file into the dashboard's SQL editor instead, then run this again.");
    process.exit(1);
  }
  console.log(`migration ${file}: applied`);
}

const supabase = (...cli: string[]) =>
  execFileSync('npx', ['--yes', 'supabase@latest', ...cli, '--project-ref', ref], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, SUPABASE_ACCESS_TOKEN: token },
  });

// 2. Secrets, through a temporary env file (values never on a command line or the screen).
const secrets: Record<string, string> = {};
if (args.has('--key-from-env')) {
  const key = envValue('PAROLE_REPORT_KEY');
  if (!key) {
    console.error(`No PAROLE_REPORT_KEY in ${READER_ENV}.`);
    process.exit(1);
  }
  secrets.PAROLE_REPORT_KEY = key;
}
if (args.has('--new-key')) {
  const keys = await generateKeys();
  secrets.PAROLE_REPORT_KEY = JSON.stringify(keys.privateJwk);
  const { kty, crv, x, y } = keys.publicJwk;
  writeFileSync(PUBLIC_KEY, `${JSON.stringify({ kty, crv, x, y }, null, 2)}\n`);
  console.log('new report key: public key saved to publicKey.json (commit it)');
}
if (args.has('--reader-token')) {
  let reader = envValue('PAROLE_READER_TOKEN');
  if (!reader) {
    reader = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
    appendFileSync(
      READER_ENV,
      `\n# Reads the report inbox (S23b). Never commit.\nPAROLE_READER_TOKEN=${reader}\n`,
    );
    console.log(`reader token: made and saved in ${READER_ENV}`);
  }
  secrets.PAROLE_READER_TOKEN = reader;
}
if (Object.keys(secrets).length > 0) {
  const dir = mkdtempSync(join(tmpdir(), 'parole-secrets-'));
  const file = join(dir, '.env');
  try {
    writeFileSync(
      file,
      Object.entries(secrets)
        .map(([k, v]) => `${k}='${v}'`)
        .join('\n'),
      {
        mode: 0o600,
      },
    );
    supabase('secrets', 'set', '--env-file', file);
    console.log(`secrets set: ${Object.keys(secrets).join(', ')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// 3. The functions.
const bundles = await bundleAll();
for (const name of FUNCTIONS) {
  const dir = join(ROOT, 'supabase/functions', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'index.ts'),
    `// Built by pnpm reports:deploy: do not edit.\n${bundles[name]}`,
  );
  supabase('functions', 'deploy', name, '--no-verify-jwt', '--use-api');
}
console.log(`Inbox ready: ${url}/functions/v1/report-submit`);
