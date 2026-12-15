/** Azure AI Speech over REST (`cognitiveservices/v1`), key in a header. */
import { escapeXml, unwrapSpeak } from '../ssml';
import { ensureOk, type Fetch, matchesLang, type TtsAdapter, type Voice } from './types';

export const AZURE_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

interface AzureVoice {
  ShortName: string;
  Locale: string;
  Gender?: string;
  VoiceType?: string;
}

/** Azure's slowest and fastest rates, as a relative change in percent. */
const AZURE_RATE_MIN = -50;
const AZURE_RATE_MAX = 100;

/**
 * Our SSML says `rate="70%"` meaning "70% of normal" (W3C, as Google reads it). Azure reads an
 * unsigned percentage as a *change* (+70%: faster), found in the live audition, so rewrite it
 * as a signed relative change (`-30%`), within Azure's range.
 */
export function azureRates(body: string): string {
  return body.replace(/rate="(\d+(?:\.\d+)?)%"/g, (_, pct: string) => {
    const change = Math.min(AZURE_RATE_MAX, Math.max(AZURE_RATE_MIN, Number(pct) - 100));
    return `rate="${change >= 0 ? '+' : ''}${change}%"`;
  });
}

/**
 * Silence Azure leaves before and after speech. By default it pads short clips to ~1.9 s
 * ("mano" was 1.87 s); exact values make it 0.7 s. 0 ms leading clipped the first sound.
 */
export const AZURE_SILENCE = { leadingMs: 50, tailingMs: 100 } as const;

/**
 * Azure needs `version`, the namespaces and a `<voice>` element around the body; `mstts:silence`
 * trims its padding (S18, checked live).
 */
export function azureSsml(ssml: string, voiceName: string): string {
  const { body, locale } = unwrapSpeak(ssml);
  const silence =
    `<mstts:silence type="Leading-exact" value="${AZURE_SILENCE.leadingMs}ms"/>` +
    `<mstts:silence type="Tailing-exact" value="${AZURE_SILENCE.tailingMs}ms"/>`;
  return (
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" ' +
    `xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${locale}">` +
    `<voice name="${escapeXml(voiceName)}">${silence}${azureRates(body)}</voice></speak>`
  );
}

export function azureAdapter(key: string, region: string, fetchFn: Fetch = fetch): TtsAdapter {
  if (!/^[a-z0-9]+$/i.test(region)) throw new Error('AZURE_SPEECH_REGION looks wrong');
  const base = `https://${region}.tts.speech.microsoft.com/cognitiveservices`;
  const auth = { 'Ocp-Apim-Subscription-Key': key };
  return {
    id: 'azure',
    settings: `${AZURE_FORMAT}; silence ${AZURE_SILENCE.leadingMs}/${AZURE_SILENCE.tailingMs} ms`,
    async listVoices(lang) {
      const res = await fetchFn(`${base}/voices/list`, { headers: auth });
      await ensureOk(res, 'Azure listVoices');
      const voices = (await res.json()) as AzureVoice[];
      return voices
        .filter((v) => matchesLang(v.Locale, lang))
        .map(
          (v): Voice => ({
            vendor: 'azure',
            name: v.ShortName,
            locale: v.Locale,
            gender: v.Gender === 'Female' ? 'female' : v.Gender === 'Male' ? 'male' : 'neutral',
            ...(v.VoiceType ? { kind: v.VoiceType } : {}),
          }),
        );
    },
    async synth({ ssml, voice }) {
      const res = await fetchFn(`${base}/v1`, {
        method: 'POST',
        headers: {
          ...auth,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': AZURE_FORMAT,
          'User-Agent': 'parole-audio-tools',
        },
        body: azureSsml(ssml, voice.name),
      });
      await ensureOk(res, `Azure synth (${voice.name})`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}
