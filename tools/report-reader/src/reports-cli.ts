/**
 * `pnpm reports`: prints the parents' problem reports, unsealed (S19c).
 *   pnpm reports           open `parole-report` issues
 *   pnpm reports --all     open and closed
 *   pnpm reports --paste   unseal text from stdin (a report sent by "Copy")
 * Output goes to the terminal only: never commit it (it is about her).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  ENV_PATH,
  type Issue,
  openAll,
  REPORT_LABEL,
  readPrivateKey,
  renderIssue,
} from './reports';

const key = readPrivateKey();
if (!key) {
  console.error(`No PAROLE_REPORT_KEY in ${ENV_PATH}. Run \`pnpm reports:keys\` first.`);
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
if (args.has('--paste')) {
  const parts = await openAll(readFileSync(0, 'utf8'), key);
  console.log(parts.length ? parts.join('\n\n---\n\n') : 'No sealed report found in the input.');
} else {
  const raw = execFileSync(
    'gh',
    [
      'issue',
      'list',
      '--label',
      REPORT_LABEL,
      '--state',
      args.has('--all') ? 'all' : 'open',
      '--limit',
      '100',
      '--json',
      'number,title,createdAt,state,body',
    ],
    { encoding: 'utf8' },
  );
  const issues = (JSON.parse(raw) as Issue[]).sort((a, b) => a.number - b.number);
  if (issues.length === 0) console.log('No reports.');
  for (const issue of issues) console.log(`${await renderIssue(issue, key)}\n`);
}
