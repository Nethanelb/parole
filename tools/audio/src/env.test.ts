import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENV_KEYS, readEnv, redact, TOOL_DIR } from './env';

describe('env', () => {
  it('.env.example documents every key, with no values', () => {
    const example = readFileSync(join(TOOL_DIR, '.env.example'), 'utf8');
    for (const k of ENV_KEYS) expect(example).toMatch(new RegExp(`^${k}=$`, 'm'));
  });

  it('reads known keys only, drops blanks, and a missing file is empty', () => {
    const dir = mkdtempSync(join(tmpdir(), 'parole-env-'));
    const file = join(dir, '.env');
    writeFileSync(file, 'GOOGLE_TTS_API_KEY= abc \nAZURE_SPEECH_KEY=\nOTHER=x\n');
    expect(readEnv(file)).toEqual({ GOOGLE_TTS_API_KEY: 'abc' });
    expect(readEnv(join(dir, 'nope'))).toEqual({});
  });

  it('redacts key values from messages', () => {
    expect(redact('bad key abc in abc', { GOOGLE_TTS_API_KEY: 'abc' })).toBe(
      'bad key <GOOGLE_TTS_API_KEY> in <GOOGLE_TTS_API_KEY>',
    );
  });
});
