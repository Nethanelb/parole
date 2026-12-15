/** Reads `tools/audio/.env` without touching `process.env`, so keys stay in one object. */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const TOOL_DIR = fileURLToPath(new URL('..', import.meta.url));
export const ENV_PATH = fileURLToPath(new URL('../.env', import.meta.url));

/** Every key the audio tools read; `.env.example` documents each one (a unit test checks). */
export const ENV_KEYS = ['GOOGLE_TTS_API_KEY', 'AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'] as const;
export type EnvKey = (typeof ENV_KEYS)[number];
export type AudioEnv = Partial<Record<EnvKey, string>>;

/** Known keys only, blank values dropped. A missing file is an empty env. */
export function readEnv(path = ENV_PATH): AudioEnv {
  if (!existsSync(path)) return {};
  const raw = parseEnv(readFileSync(path, 'utf8'));
  const env: AudioEnv = {};
  for (const k of ENV_KEYS) {
    const v = raw[k]?.trim();
    if (v) env[k] = v;
  }
  return env;
}

/** Replaces every secret value in a message, so errors can be printed safely. */
export function redact(message: string, env: AudioEnv): string {
  let out = message;
  for (const k of ['GOOGLE_TTS_API_KEY', 'AZURE_SPEECH_KEY'] as const) {
    const v = env[k];
    if (v) out = out.split(v).join(`<${k}>`);
  }
  return out;
}
