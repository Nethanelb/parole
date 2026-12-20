/** Edge function `reports-read` (S23b): reports unsealed, for the reader token only. */
import { handleRead } from '../inbox';
import { postgrestStore } from '../store';
import { env, guard } from './deno';

const store = postgrestStore(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
const rawKey = env('PAROLE_REPORT_KEY');
const privateKey = rawKey ? (JSON.parse(rawKey) as JsonWebKey) : undefined;

Deno.serve(
  guard((req) => handleRead(req, { store, readerToken: env('PAROLE_READER_TOKEN'), privateKey })),
);
