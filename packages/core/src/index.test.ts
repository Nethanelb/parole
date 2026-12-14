import { describe, expect, it } from 'vitest';
import { isLanguageCode, SUPPORTED_LANGUAGES } from './index';

describe('core smoke test', () => {
  it('knows Italian is supported', () => {
    expect(SUPPORTED_LANGUAGES).toContain('it');
    expect(isLanguageCode('it')).toBe(true);
    expect(isLanguageCode('xx')).toBe(false);
  });
});
