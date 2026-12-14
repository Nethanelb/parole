// @vitest-environment node
/** The child app must never use browser speech synthesis (CLAUDE.md, "Audio"). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('..', import.meta.url));
// Split so this file doesn't match itself.
const FORBIDDEN = ['speech' + 'Synthesis', 'SpeechSynthesis' + 'Utterance'];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    return e.isDirectory() ? files(path) : /\.(ts|tsx|js|jsx)$/.test(e.name) ? [path] : [];
  });
}

describe('no speech synthesis', () => {
  it('never appears in apps/child/src', () => {
    const all = files(SRC);
    expect(all.length).toBeGreaterThan(10);
    const offenders = all.filter((f) => {
      const text = readFileSync(f, 'utf8');
      return FORBIDDEN.some((word) => text.includes(word));
    });
    expect(offenders).toEqual([]);
  });
});
