/**
 * The app's event log (S19c). `logEvent` never throws and never waits: logging must not get
 * in the way of play. Events stay on the phone; a parent's report includes the recent ones.
 */
import { eventsRepo, type LogEvent } from '../data';

type Data = NonNullable<LogEvent['data']>;

/** Longest text kept in one field (error messages, warnings). */
const MAX_TEXT = 200;

function clean(data: Record<string, unknown>): Data {
  const out: Data = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (v !== undefined && v !== null) out[k] = String(v).slice(0, MAX_TEXT);
  }
  return out;
}

export function logEvent(kind: string, data?: Record<string, unknown>, ts = Date.now()): void {
  const event: LogEvent = data ? { ts, kind, data: clean(data) } : { ts, kind };
  // The original warn, so a failing log can't log itself in a loop.
  eventsRepo.add(event).catch((error: unknown) => originalWarn('[log] could not log', error));
}

let originalWarn: typeof console.warn = console.warn.bind(console);

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

/**
 * Once at start-up: the app version, then errors, `[parole]` warnings (every "could not …" in
 * the app), and going online or offline. Returns a function that removes the listeners.
 */
export function installLogging(version: string): () => void {
  logEvent('app-start', {
    version,
    online: navigator.onLine,
    installed: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
  });
  const onError = (e: ErrorEvent) =>
    logEvent('error', { message: e.message, at: `${e.filename}:${e.lineno}` });
  const onRejection = (e: PromiseRejectionEvent) =>
    logEvent('error', { message: describe(e.reason), unhandled: true });
  const onOnline = () => logEvent('online');
  const onOffline = () => logEvent('offline');
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  originalWarn = console.warn.bind(console);
  const warn = originalWarn;
  console.warn = (...args: unknown[]) => {
    warn(...args);
    const [first, ...rest] = args;
    if (typeof first === 'string' && first.startsWith('[parole]')) {
      logEvent('warn', { message: [first, ...rest.map(describe)].join(' ') });
    }
  };
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    console.warn = warn;
  };
}
