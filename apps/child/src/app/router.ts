import { useEffect, useState } from 'preact/hooks';

/** Hash routes work on GitHub Pages without a 404 workaround. */
export type Route =
  | { name: 'home' }
  | { name: 'play'; gameId: string }
  | { name: 'calm' }
  | { name: 'album' }
  | { name: 'parent' }
  /** S22g: her Verifica, started by a parent or from home's weekly suggestion. */
  | { name: 'verifica' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  const [head, arg] = parts;
  if (head === 'calm' && parts.length === 1) return { name: 'calm' };
  if (head === 'album' && parts.length === 1) return { name: 'album' };
  if (head === 'parent' && parts.length === 1) return { name: 'parent' };
  if (head === 'verifica' && parts.length === 1) return { name: 'verifica' };
  if (head === 'play' && arg && parts.length === 2) {
    return { name: 'play', gameId: decodeURIComponent(arg) };
  }
  return { name: 'home' };
}

export function href(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'play':
      return `#/play/${encodeURIComponent(route.gameId)}`;
    case 'calm':
      return '#/calm';
    case 'album':
      return '#/album';
    case 'parent':
      return '#/parent';
    case 'verifica':
      return '#/verifica';
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
