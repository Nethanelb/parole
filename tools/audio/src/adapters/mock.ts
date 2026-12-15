/** Offline stand-in: two fake voices that return the shared silent MP3. For tests and keyless runs. */
import { silentMp3 } from '@parole/audio-assets';
import type { TtsAdapter, Voice } from './types';

export function mockAdapter(): TtsAdapter {
  const voices = (locale: string): Voice[] => [
    { vendor: 'mock', name: `${locale}-Mock-A`, locale, gender: 'female', kind: 'Mock' },
    { vendor: 'mock', name: `${locale}-Mock-B`, locale, gender: 'male', kind: 'Mock' },
  ];
  return {
    id: 'mock',
    async listVoices(lang) {
      return voices(lang.includes('-') ? lang : `${lang}-${lang.toUpperCase()}`);
    },
    async synth() {
      return silentMp3().bytes;
    },
  };
}
