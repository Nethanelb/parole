import { describe, expect, it } from 'vitest';
import { MIN_TAP_SIZE_PX } from './index';

describe('ui smoke test', () => {
  it('keeps tap targets at least 56 px', () => {
    expect(MIN_TAP_SIZE_PX).toBeGreaterThanOrEqual(56);
  });
});
