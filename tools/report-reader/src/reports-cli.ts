/**
 * `pnpm reports`: prints the parents' problem reports, unsealed (S19c, S23b).
 *   pnpm reports             unread reports from the inbox on Supabase (the server opens them)
 *   pnpm reports --all       read ones too
 *   pnpm reports --done 3,4  marks reports 3 and 4 read (once they are fixed or filed)
 *   pnpm reports --github    open `parole-report` GitHub issues instead (needs the old key)
 *   pnpm reports --paste     unseal text from stdin (a report sent by "Copy")
 * The inbox needs PAROLE_READER_TOKEN (in `tools/report-reader/.env`, or added by the network
 * proxy in a cloud session). Output goes to the terminal only: never commit it.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  ENV_PATH,
  fetchServerReports,
  type Issue,
  markServerReports,
  openAll,
  REPORT_LABEL,
  readEnv,
  readPrivateKey,
  renderIssue,
  renderServerReport,
  serverUrl,
} from './reports';

const argv = process.argv.slice(2);
const args = new Set(argv);
const url = serverUrl();

function needKey(): JsonWebKey {
  const key = readPrivateKey();
  if (!key) {
    console.error(`No PAROLE_REPORT_KEY in ${ENV_PATH}. Run \`pnpm reports:keys\` first.`);
    process.exit(1);
  }
  return key;
}

if (args.has('--paste')) {
  const parts = await openAll(readFileSync(0, 'utf8'), needKey());
  console.log(parts.length ? parts.join('\n\n---\n\n') : 'No sealed report found in the input.');
} else if (args.has('--github') || !url) {
  const key = needKey();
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
} else {
  // In a cloud session the proxy swaps this placeholder for the saved reader token.
  const token = readEnv('PAROLE_READER_TOKEN') ?? 'reader-token-placeholder';
  const done = argv[argv.indexOf('--done') + 1];
  if (args.has('--done')) {
    const ids = (done ?? '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length === 0) {
      console.error('Usage: pnpm reports --done 3,4');
      process.exit(1);
    }
    await markServerReports(url, token, ids);
    console.log(`Marked read: ${ids.join(', ')}`);
  } else {
    const reports = await fetchServerReports(url, token, args.has('--all'));
    if (reports.length === 0) console.log('No reports.');
    for (const r of reports) console.log(`${renderServerReport(r)}\n`);
  }
}
