/** The bits of Deno the edge functions use (they run on Supabase, built by `build.ts`). */
declare global {
  const Deno: {
    serve(handler: (req: Request) => Response | Promise<Response>): unknown;
    env: { get(name: string): string | undefined };
  };
}

export function env(name: string): string {
  return Deno.env.get(name) ?? '';
}

/** Logs the error (Supabase keeps function logs) and answers 500 without details. */
export function guard(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await handler(req);
    } catch (error) {
      console.error(error);
      return new Response(JSON.stringify({ error: 'server error' }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      });
    }
  };
}
