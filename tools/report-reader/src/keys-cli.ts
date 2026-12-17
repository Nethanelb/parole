/**
 * `pnpm reports:keys`: makes the report key pair (S19c). The public key goes into the child
 * app (it can only lock); the private key into the git-ignored `tools/report-reader/.env`.
 * Refuses to replace an existing private key unless `--force` (old reports would be lost).
 */
import { writeFileSync } from 'node:fs';
import { generateKeys } from '@parole/sealed';
import { ENV_PATH, PUBLIC_KEY_PATH, readPrivateKey } from './reports';

if (readPrivateKey() && !process.argv.includes('--force')) {
  console.error(`${ENV_PATH} already has a key. Reports sealed for it need it: keeping it.`);
  console.error('Pass --force to replace it anyway.');
  process.exit(1);
}
const { publicJwk, privateJwk } = await generateKeys();
const pub = { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y };
writeFileSync(PUBLIC_KEY_PATH, `${JSON.stringify(pub, null, 2)}\n`);
writeFileSync(
  ENV_PATH,
  `# Private key for the parents' sealed reports (S19c). Never commit; keep a copy safe.\nPAROLE_REPORT_KEY=${JSON.stringify(privateJwk)}\n`,
);
console.log(`Public key → ${PUBLIC_KEY_PATH} (commit it)`);
console.log(`Private key → ${ENV_PATH} (git-ignored: save a copy in a password manager)`);
