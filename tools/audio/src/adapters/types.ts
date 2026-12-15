export type VendorId = 'google' | 'azure' | 'mock';
export type VoiceGender = 'female' | 'male' | 'neutral';

export interface Voice {
  vendor: VendorId;
  /** The vendor's voice name, e.g. `it-IT-Neural2-A` or `it-IT-ElsaNeural`. */
  name: string;
  /** BCP 47 locale, e.g. `it-IT`. */
  locale: string;
  gender: VoiceGender;
  /** Vendor's voice family (Neural2, Wavenet, Neural, …) when it says. */
  kind?: string;
}

export interface SynthRequest {
  /** A whole `<speak>` document from `ssml.ts`. */
  ssml: string;
  voice: Voice;
}

/** A text-to-speech vendor. Plain `fetch`, no SDKs; keys never reach logs or errors. */
export interface TtsAdapter {
  id: VendorId;
  /** Voices for a language (`it`) or locale (`it-IT`). */
  listVoices(lang: string): Promise<Voice[]>;
  /** MP3 bytes, mono, 24 kHz where the vendor allows. */
  synth(req: SynthRequest): Promise<Uint8Array>;
  /**
   * Output settings that change the audio but aren't in the SSML (format, silence): part of the
   * generator's hash, so changing them regenerates every clip.
   */
  settings?: string;
}

/** A failed vendor call; `status` lets the generator retry 429 and 5xx. */
export class HttpError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export type Fetch = typeof fetch;

/** Throws a readable error for a failed response (status + a little of the body, no headers). */
export async function ensureOk(res: Response, what: string): Promise<void> {
  if (res.ok) return;
  const body = (await res.text().catch(() => '')).slice(0, 300);
  throw new HttpError(`${what} failed: HTTP ${res.status}${body ? ` ${body}` : ''}`, res.status);
}

export function matchesLang(locale: string, lang: string): boolean {
  const l = locale.toLowerCase();
  const want = lang.toLowerCase();
  return l === want || l.startsWith(`${want}-`);
}
