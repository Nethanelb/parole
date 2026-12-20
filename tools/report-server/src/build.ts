/** Bundles each edge function into one self-contained file for Deno (S23b). */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const FUNCTIONS = ['report-submit', 'reports-read'] as const;
export const OUT_DIR = fileURLToPath(new URL('../dist/functions/', import.meta.url));

/** Returns each function's bundled source, by name. */
export async function bundleAll(): Promise<Record<string, string>> {
  mkdirSync(OUT_DIR, { recursive: true });
  const out: Record<string, string> = {};
  for (const name of FUNCTIONS) {
    const result = await build({
      entryPoints: [fileURLToPath(new URL(`./functions/${name}.ts`, import.meta.url))],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      target: 'es2022',
      write: false,
      outfile: `${OUT_DIR}${name}.js`,
    });
    out[name] = result.outputFiles[0]?.text ?? '';
  }
  return out;
}
