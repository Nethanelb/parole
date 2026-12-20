/** Edge function `report-submit` (S23b): the phone posts one sealed report. */
import { handleSubmit } from '../inbox';
import { postgrestStore } from '../store';
import { env, guard } from './deno';

const store = postgrestStore(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
const origins = (env('PAROLE_ORIGINS') || 'https://nethanelb.github.io')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

Deno.serve(guard((req) => handleSubmit(req, { store, origins })));
