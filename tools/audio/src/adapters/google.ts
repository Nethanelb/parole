/** Google Cloud Text-to-Speech over REST (`v1/text:synthesize`), API key in a header. */
import { ensureOk, type Fetch, matchesLang, type TtsAdapter, type Voice } from './types';

const BASE = 'https://texttospeech.googleapis.com/v1';

interface GoogleVoice {
  languageCodes: string[];
  name: string;
  ssmlGender?: 'FEMALE' | 'MALE' | 'NEUTRAL' | 'SSML_VOICE_GENDER_UNSPECIFIED';
}

const GENDER = { FEMALE: 'female', MALE: 'male' } as const;

/** `it-IT-Neural2-A` → `Neural2`. */
function kindOf(name: string): string | undefined {
  return name.split('-')[2];
}

export function googleAdapter(apiKey: string, fetchFn: Fetch = fetch): TtsAdapter {
  const headers = { 'X-Goog-Api-Key': apiKey };
  return {
    id: 'google',
    async listVoices(lang) {
      const res = await fetchFn(`${BASE}/voices?languageCode=${encodeURIComponent(lang)}`, {
        headers,
      });
      await ensureOk(res, 'Google listVoices');
      const { voices = [] } = (await res.json()) as { voices?: GoogleVoice[] };
      return voices.flatMap((v): Voice[] => {
        const locale = v.languageCodes.find((c) => matchesLang(c, lang));
        if (!locale) return [];
        const g = v.ssmlGender === 'FEMALE' || v.ssmlGender === 'MALE' ? v.ssmlGender : undefined;
        const kind = kindOf(v.name);
        return [
          {
            vendor: 'google',
            name: v.name,
            locale,
            gender: g ? GENDER[g] : 'neutral',
            ...(kind ? { kind } : {}),
          },
        ];
      });
    },
    async synth({ ssml, voice }) {
      const res = await fetchFn(`${BASE}/text:synthesize`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          input: { ssml },
          voice: { languageCode: voice.locale, name: voice.name },
          audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000 },
        }),
      });
      await ensureOk(res, `Google synth (${voice.name})`);
      const { audioContent } = (await res.json()) as { audioContent?: string };
      if (!audioContent) throw new Error(`Google synth (${voice.name}) returned no audio`);
      return new Uint8Array(Buffer.from(audioContent, 'base64'));
    },
  };
}
