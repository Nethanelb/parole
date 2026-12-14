import { describe, expect, it } from 'vitest';
import { t } from './index';

describe('t', () => {
  it('returns the Italian text for a key', () => {
    expect(t('app.title')).toBe('Parole');
  });

  it('fills placeholders', () => {
    expect(t('stars.label', { n: 4 })).toBe('4 stelle');
  });

  it('leaves unknown placeholders alone', () => {
    expect(t('stars.label', {})).toBe('{n} stelle');
  });
});
