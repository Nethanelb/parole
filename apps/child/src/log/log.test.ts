import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const added: { kind: string; data?: Record<string, unknown> }[] = [];
vi.mock('../data', () => ({
  eventsRepo: {
    add: (e: { kind: string; data?: Record<string, unknown> }) => {
      added.push(e);
      return Promise.resolve();
    },
  },
}));

const { installLogging, logEvent } = await import('./index');

describe('event log', () => {
  let remove: () => void = () => {};
  beforeEach(() => {
    added.length = 0;
  });
  afterEach(() => remove());

  it('keeps flat, short fields only', () => {
    logEvent('x', { a: 1, b: true, c: 'y'.repeat(500), d: undefined, e: { deep: 1 } });
    const data = added[0]?.data ?? {};
    expect(data.a).toBe(1);
    expect(data.b).toBe(true);
    expect(String(data.c)).toHaveLength(200);
    expect('d' in data).toBe(false);
    expect(data.e).toBe('[object Object]');
  });

  it('logs the start, [parole] warnings and going offline', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    remove = installLogging('0.1.0 test');
    console.warn('[parole] could not save', new Error('quota'));
    console.warn('someone else');
    window.dispatchEvent(new Event('offline'));
    expect(added.map((e) => e.kind)).toEqual(['app-start', 'warn', 'offline']);
    expect(added[0]?.data?.version).toBe('0.1.0 test');
    expect(added[1]?.data?.message).toBe('[parole] could not save Error: quota');
    remove();
    spy.mockRestore();
  });
});
