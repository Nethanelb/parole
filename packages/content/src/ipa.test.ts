import { describe, expect, it } from 'vitest';
import { italianIpa } from './ipa';

describe('italianIpa', () => {
  it.each([
    ['gna', 'ɲa'],
    ['glia', 'ʎa'],
    ['gli', 'ʎi'],
    ['glo', 'ɡlo'],
    ['scia', 'ʃa'],
    ['sce', 'ʃe'],
    ['sca', 'ska'],
    ['chi', 'ki'],
    ['ghe', 'ɡe'],
    ['ce', 'tʃe'],
    ['cia', 'tʃa'],
    ['ci', 'tʃi'],
    ['gio', 'dʒo'],
    ['ge', 'dʒe'],
    ['ca', 'ka'],
    ['qua', 'kwa'],
    ['guan', 'ɡwan'],
    ['pie', 'pje'],
    ['buo', 'bwo'],
    ['mai', 'maj'],
    ['iu', 'ju'],
    ['buoi', 'bwoj'],
    ['bè', 'bɛ'],
    ['pò', 'pɔ'],
    ['sbal', 'zbal'],
    ['sta', 'sta'],
    ['ho', 'o'],
    ['pi', 'pi'],
    ['va', 'va'],
  ])('%s → %s', (text, ipa) => {
    expect(italianIpa(text)).toBe(ipa);
  });
});
