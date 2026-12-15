import type { AudioEnv } from '../env';
import { azureAdapter } from './azure';
import { googleAdapter } from './google';
import { mockAdapter } from './mock';
import type { Fetch, TtsAdapter } from './types';

export { AZURE_FORMAT, AZURE_SILENCE, azureAdapter, azureRates, azureSsml } from './azure';
export { googleAdapter } from './google';
export { mockAdapter } from './mock';
export type { SynthRequest, TtsAdapter, VendorId, Voice, VoiceGender } from './types';
export { HttpError } from './types';

/** The real vendors whose keys are set; the mock only when none is (or when asked for). */
export function adaptersFromEnv(
  env: AudioEnv,
  opts: { mock?: boolean; fetchFn?: Fetch } = {},
): TtsAdapter[] {
  if (opts.mock) return [mockAdapter()];
  const out: TtsAdapter[] = [];
  if (env.GOOGLE_TTS_API_KEY) out.push(googleAdapter(env.GOOGLE_TTS_API_KEY, opts.fetchFn));
  if (env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION)
    out.push(azureAdapter(env.AZURE_SPEECH_KEY, env.AZURE_SPEECH_REGION, opts.fetchFn));
  return out.length ? out : [mockAdapter()];
}
