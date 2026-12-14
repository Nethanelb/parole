import { describe, expect, it } from 'vitest';
import { languageCodeSchema } from './index';

describe('content smoke test', () => {
  it('validates language codes with zod', () => {
    expect(languageCodeSchema.parse('it')).toBe('it');
    expect(languageCodeSchema.safeParse('xx').success).toBe(false);
  });
});
