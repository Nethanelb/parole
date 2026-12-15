import { describe, expect, it } from 'vitest';
import { phoneme, sentence, slow, syllables, unwrapSpeak, word } from './ssml';

describe('ssml', () => {
  it('word at normal rate has no prosody; other rates do', () => {
    expect(word('mano')).toBe('<speak xml:lang="it-IT">mano</speak>');
    expect(word('mano', 85)).toBe(
      '<speak xml:lang="it-IT"><prosody rate="85%">mano</prosody></speak>',
    );
  });
  it('slow is 70%', () => {
    expect(slow('mano')).toContain('<prosody rate="70%">mano</prosody>');
  });
  it('syllables get 400 ms breaks between them only', () => {
    expect(syllables(['ma', 'no'])).toBe(
      '<speak xml:lang="it-IT">ma<break time="400ms"/>no</speak>',
    );
  });
  it('phoneme uses IPA with a fallback text, at half speed (live fix: sounds were a blip)', () => {
    expect(phoneme('dz', 'z')).toBe(
      '<speak xml:lang="it-IT"><prosody rate="50%">' +
        '<phoneme alphabet="ipa" ph="dz">z</phoneme></prosody></speak>',
    );
    expect(phoneme('mː', 'mmm')).toContain('ph="mː"');
  });
  it('sentence is one <s> and text is escaped', () => {
    expect(sentence('Tom & <Jerry>')).toBe(
      '<speak xml:lang="it-IT"><s>Tom &amp; &lt;Jerry&gt;</s></speak>',
    );
    expect(word("l'ape")).toContain('l&apos;ape');
  });
  it('unwrapSpeak returns body and locale', () => {
    expect(unwrapSpeak(word('sole', 100, 'fr-FR'))).toEqual({ body: 'sole', locale: 'fr-FR' });
    expect(() => unwrapSpeak('mano')).toThrow();
  });
});
