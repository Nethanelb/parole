import { describe, expect, it } from 'vitest';
import { slow, word } from '../ssml';
import {
  AZURE_FORMAT,
  adaptersFromEnv,
  azureAdapter,
  azureRates,
  azureSsml,
  googleAdapter,
  mockAdapter,
} from '.';
import { HttpError, type Voice } from './types';

type Call = { url: string; init: RequestInit | undefined };

function fakeFetch(respond: (url: string) => Response) {
  const calls: Call[] = [];
  const fn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return respond(url);
  }) as typeof fetch;
  return { fn, calls };
}

const KEY = 'secret-key-123';
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

describe('google adapter', () => {
  const voice: Voice = {
    vendor: 'google',
    name: 'it-IT-Neural2-A',
    locale: 'it-IT',
    gender: 'female',
  };

  it('lists Italian voices with gender and kind, key in a header not the URL', async () => {
    const f = fakeFetch(() =>
      json({
        voices: [
          { languageCodes: ['it-IT'], name: 'it-IT-Neural2-A', ssmlGender: 'FEMALE' },
          { languageCodes: ['it-IT'], name: 'it-IT-Wavenet-C', ssmlGender: 'MALE' },
          { languageCodes: ['fr-FR'], name: 'fr-FR-Neural2-A', ssmlGender: 'FEMALE' },
        ],
      }),
    );
    const voices = await googleAdapter(KEY, f.fn).listVoices('it');
    expect(voices).toEqual([
      {
        vendor: 'google',
        name: 'it-IT-Neural2-A',
        locale: 'it-IT',
        gender: 'female',
        kind: 'Neural2',
      },
      {
        vendor: 'google',
        name: 'it-IT-Wavenet-C',
        locale: 'it-IT',
        gender: 'male',
        kind: 'Wavenet',
      },
    ]);
    expect(f.calls[0]?.url).not.toContain(KEY);
    expect(f.calls[0]?.init?.headers).toMatchObject({ 'X-Goog-Api-Key': KEY });
  });

  it('synthesises MP3 at 24 kHz from SSML', async () => {
    const f = fakeFetch(() => json({ audioContent: Buffer.from([1, 2, 3]).toString('base64') }));
    const bytes = await googleAdapter(KEY, f.fn).synth({ ssml: word('mano'), voice });
    expect([...bytes]).toEqual([1, 2, 3]);
    const call = f.calls[0];
    expect(call?.url).toBe('https://texttospeech.googleapis.com/v1/text:synthesize');
    expect(JSON.parse(String(call?.init?.body))).toEqual({
      input: { ssml: word('mano') },
      voice: { languageCode: 'it-IT', name: 'it-IT-Neural2-A' },
      audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000 },
    });
  });

  it('errors carry the status, never the key', async () => {
    const f = fakeFetch(() => json({ error: { message: 'API key not valid' } }, 400));
    const err = await googleAdapter(KEY, f.fn)
      .synth({ ssml: word('mano'), voice })
      .catch((e: Error) => e);
    expect(String(err)).toContain('HTTP 400');
    expect(String(err)).not.toContain(KEY);
  });
});

describe('azure adapter', () => {
  const voice: Voice = {
    vendor: 'azure',
    name: 'it-IT-ElsaNeural',
    locale: 'it-IT',
    gender: 'female',
  };

  it('lists voices of the language only', async () => {
    const f = fakeFetch(() =>
      json([
        { ShortName: 'it-IT-ElsaNeural', Locale: 'it-IT', Gender: 'Female', VoiceType: 'Neural' },
        { ShortName: 'it-IT-DiegoNeural', Locale: 'it-IT', Gender: 'Male', VoiceType: 'Neural' },
        { ShortName: 'fr-FR-DeniseNeural', Locale: 'fr-FR', Gender: 'Female', VoiceType: 'Neural' },
      ]),
    );
    const voices = await azureAdapter(KEY, 'westeurope', f.fn).listVoices('it-IT');
    expect(voices.map((v) => [v.name, v.gender, v.kind])).toEqual([
      ['it-IT-ElsaNeural', 'female', 'Neural'],
      ['it-IT-DiegoNeural', 'male', 'Neural'],
    ]);
    expect(f.calls[0]?.url).toBe(
      'https://westeurope.tts.speech.microsoft.com/cognitiveservices/voices/list',
    );
  });

  it('posts SSML wrapped in <voice> and asks for 24 kHz mono MP3', async () => {
    const f = fakeFetch(() => new Response(new Uint8Array([9, 8])));
    const bytes = await azureAdapter(KEY, 'westeurope', f.fn).synth({ ssml: word('mano'), voice });
    expect([...bytes]).toEqual([9, 8]);
    const call = f.calls[0];
    expect(call?.url).toBe('https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1');
    expect(call?.init?.headers).toMatchObject({
      'Ocp-Apim-Subscription-Key': KEY,
      'X-Microsoft-OutputFormat': AZURE_FORMAT,
      'Content-Type': 'application/ssml+xml',
    });
    expect(call?.init?.body).toBe(azureSsml(word('mano'), 'it-IT-ElsaNeural'));
    expect(String(call?.init?.body)).toMatch(/<voice name="it-IT-ElsaNeural">.*mano<\/voice>/);
    expect(String(call?.init?.body)).toContain('version="1.0"');
  });

  it('turns "70% of normal" into Azure\'s relative -30% (live fix: 70% was read as +70%)', () => {
    expect(azureSsml(slow('mano'), 'v')).toContain('<prosody rate="-30%">mano</prosody>');
    expect(azureRates('<prosody rate="50%">')).toBe('<prosody rate="-50%">');
    expect(azureRates('<prosody rate="120%">')).toBe('<prosody rate="+20%">');
    expect(azureRates('<prosody rate="100%">')).toBe('<prosody rate="+0%">');
    expect(azureRates('<prosody rate="30%">')).toBe('<prosody rate="-50%">');
    expect(azureRates('<prosody rate="-10%">')).toBe('<prosody rate="-10%">');
    expect(azureRates('<prosody rate="slow">ab</prosody>')).toBe(
      '<prosody rate="slow">ab</prosody>',
    );
  });

  it("trims Azure's silence padding with mstts:silence (live fix: clips were ~1.9 s)", () => {
    const ssml = azureSsml(word('mano'), 'v');
    expect(ssml).toContain('xmlns:mstts="https://www.w3.org/2001/mstts"');
    expect(ssml).toContain('<voice name="v"><mstts:silence type="Leading-exact" value="50ms"/>');
    expect(ssml).toContain('<mstts:silence type="Tailing-exact" value="100ms"/>mano</voice>');
    expect(azureAdapter(KEY, 'westeurope').settings).toContain('silence 50/100');
  });

  it('errors carry the HTTP status for retries', async () => {
    const f = fakeFetch(() => new Response('slow down', { status: 429 }));
    const err = await azureAdapter(KEY, 'westeurope', f.fn)
      .synth({ ssml: word('mano'), voice })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect((err as HttpError).status).toBe(429);
  });

  it('rejects a malformed region (it goes into the URL)', () => {
    expect(() => azureAdapter(KEY, 'evil.com/x')).toThrow();
  });
});

describe('mock and choice of adapters', () => {
  it('mock returns a silent MP3 for any voice', async () => {
    const m = mockAdapter();
    const [v] = await m.listVoices('it');
    expect(v?.locale).toBe('it-IT');
    const bytes = await m.synth({ ssml: word('mano'), voice: v as Voice });
    expect([...bytes.slice(0, 2)]).toEqual([0xff, 0xfb]);
  });

  it('uses vendors whose keys are set, else the mock', () => {
    expect(adaptersFromEnv({}).map((a) => a.id)).toEqual(['mock']);
    expect(adaptersFromEnv({ AZURE_SPEECH_KEY: 'k' }).map((a) => a.id)).toEqual(['mock']);
    expect(
      adaptersFromEnv({
        GOOGLE_TTS_API_KEY: 'g',
        AZURE_SPEECH_KEY: 'k',
        AZURE_SPEECH_REGION: 'westeurope',
      }).map((a) => a.id),
    ).toEqual(['google', 'azure']);
    expect(adaptersFromEnv({ GOOGLE_TTS_API_KEY: 'g' }, { mock: true }).map((a) => a.id)).toEqual([
      'mock',
    ]);
  });
});
