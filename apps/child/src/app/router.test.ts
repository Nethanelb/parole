import { describe, expect, it } from 'vitest';
import { href, parseRoute, type Route } from './router';

describe('parseRoute', () => {
  it.each([
    ['', { name: 'home' }],
    ['#', { name: 'home' }],
    ['#/', { name: 'home' }],
    ['#/calm', { name: 'calm' }],
    ['#/calm/', { name: 'calm' }],
    ['#/album', { name: 'album' }],
    ['#/parent', { name: 'parent' }],
    ['#/play/minpair', { name: 'play', gameId: 'minpair' }],
  ] as [string, Route][])('%s', (hash, expected) => {
    expect(parseRoute(hash)).toEqual(expected);
  });

  it('falls back to home for unknown routes', () => {
    expect(parseRoute('#/nope')).toEqual({ name: 'home' });
    expect(parseRoute('#/play')).toEqual({ name: 'home' });
    expect(parseRoute('#/play/a/b')).toEqual({ name: 'home' });
  });

  it('round-trips through href', () => {
    const routes: Route[] = [
      { name: 'home' },
      { name: 'calm' },
      { name: 'album' },
      { name: 'parent' },
      { name: 'play', gameId: 'b d p q' },
    ];
    for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  });
});
