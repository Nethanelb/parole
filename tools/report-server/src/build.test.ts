import { generateKeys, seal } from '@parole/sealed';
import { afterEach, describe, expect, it } from 'vitest';
import { bundleAll } from './build';
import { READER_HEADER } from './inbox';

type Handler = (req: Request) => Promise<Response>;

/** Runs a bundled function with a stand-in for Deno and for the PostgREST table. */
async function load(code: string, env: Record<string, string>, fetcher: typeof fetch) {
  let handler: Handler | undefined;
  const g = globalThis as unknown as { Deno?: unknown; fetch: typeof fetch };
  g.Deno = {
    serve: (h: Handler) => {
      handler = h;
    },
    env: { get: (k: string) => env[k] },
  };
  const realFetch = g.fetch;
  g.fetch = fetcher;
  try {
    await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  } finally {
    g.fetch = realFetch;
  }
  if (!handler) throw new Error('the function never called Deno.serve');
  return handler;
}

afterEach(() => {
  delete (globalThis as { Deno?: unknown }).Deno;
});

describe('edge function bundles', () => {
  it('builds both functions into self-contained files', async () => {
    const bundles = await bundleAll();
    for (const code of Object.values(bundles)) {
      expect(code).toContain('Deno.serve');
      expect(code).not.toMatch(/from\s+["']@parole/);
    }
  }, 30_000);

  it('the reader bundle unseals rows from the table', async () => {
    const keys = await generateKeys();
    const sealed = await seal('una o due', keys.publicJwk);
    const calls: string[] = [];
    const fetcher = (async (url: string | URL | Request) => {
      calls.push(String(url));
      const row = {
        id: 7,
        uid: 'u',
        kind: 'problem',
        saved_at: 's',
        received_at: 'r',
        app_version: '',
        sealed,
        read_at: null,
      };
      return new Response(JSON.stringify([row]), { status: 200 });
    }) as typeof fetch;
    const { 'reports-read': code = '' } = await bundleAll();
    const handler = await load(
      code,
      {
        SUPABASE_URL: 'https://ref.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service',
        PAROLE_READER_TOKEN: 'reader',
        PAROLE_REPORT_KEY: JSON.stringify(keys.privateJwk),
      },
      fetcher,
    );
    const realFetch = globalThis.fetch;
    globalThis.fetch = fetcher;
    try {
      const res = await handler(
        new Request('https://ref.supabase.co/functions/v1/reports-read', {
          headers: { [READER_HEADER]: 'reader' },
        }),
      );
      const body = (await res.json()) as { reports: { text: string }[] };
      expect(body.reports[0]?.text).toBe('una o due');
      expect(calls[0]).toContain('https://ref.supabase.co/rest/v1/reports?select=*');
    } finally {
      globalThis.fetch = realFetch;
    }
  }, 30_000);
});
