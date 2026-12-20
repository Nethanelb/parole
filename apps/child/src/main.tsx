import '@parole/ui/styles.css';
import './app.css';
import { render } from 'preact';
import { App } from './app/App';
import { APP_VERSION } from './app/version';
import { startPreload } from './audio';
import { reportsRepo, requestPersistence, settingsRepo } from './data';
import { installLogging } from './log';
import { installReportUpload, SERVER_URL } from './report/upload';

if (import.meta.env.MODE === 'test') {
  void import('./session/testHooks').then((m) => m.installTestHooks());
}

// The event log for the parents' problem reports (S19c), before anything can go wrong.
installLogging(APP_VERSION);

// Saved problem reports go to the parents' inbox whenever the phone is online (S23b).
installReportUpload({ repo: reportsRepo, url: SERVER_URL, version: APP_VERSION });

const root = document.getElementById('app');
if (root) render(<App />, root);

// First run: create the device and child ids, and ask the browser to keep our storage.
// Failures here must never block play, so they are only logged.
void settingsRepo
  .ids()
  .then(() => requestPersistence())
  // Then download the clips (first run, or a new manifest), with a progress bar on home.
  .then(() => startPreload())
  .catch((error: unknown) => console.warn('[parole] storage setup failed', error));

// Android keeps an installed app in memory: reopening it doesn't reload the page. So the
// download also runs (only what is missing) when the app comes back on screen or the phone
// goes back online (S19b: a phone stayed silent offline).
const again = () => void startPreload();
window.addEventListener('online', again);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') again();
});
