import { useRegisterSW } from 'virtual:pwa-register/preact';
import { loadLanguage } from '@parole/content';
import type { CurriculumPosition } from '@parole/core';
import { useEffect, useState } from 'preact/hooks';
import { Album } from '../album/Album';
import { Calm } from '../calm/Calm';
import { getPlayPosition, progressRepo, settingsRepo } from '../data';
import { findGame } from '../games/registry';
import { ParentLocal } from '../parent-local/ParentLocal';
import { Home } from '../screens/Home';
import { PlayScreen } from '../session/PlayScreen';
import { applyLetterCase } from './letterCase';
import { navigate, useRoute } from './router';

const curriculum = loadLanguage('it').curriculum;

interface HomeData {
  stars: number;
  position: CurriculumPosition;
  testMode: boolean;
}

/** Stars and stage for the home screen, reloaded each time she comes back to it. */
function useHomeData(active: boolean): HomeData | undefined {
  const [data, setData] = useState<HomeData | undefined>();
  useEffect(() => {
    if (!active) return;
    let live = true;
    Promise.all([progressRepo.get(), getPlayPosition(), settingsRepo.get('testMode')])
      .then(
        ([progress, position, testMode]) =>
          live && setData({ stars: progress.stars, position, testMode }),
      )
      .catch((error: unknown) => console.warn('[parole] could not load home data', error));
    return () => {
      live = false;
    };
  }, [active]);
  return data;
}

/** Re-reads the letter case on every screen change (the parent area may have changed it). */
function useLetterCase(routeName: string): void {
  useEffect(() => {
    settingsRepo
      .get('letterCase')
      .then((c) => applyLetterCase(c))
      .catch((error: unknown) => console.warn('[parole] could not load the letter case', error));
  }, [routeName]);
}

const goHome = () => navigate({ name: 'home' });

/** An unknown game id (e.g. a game hidden in this build) goes back home. */
function GoHome() {
  useEffect(goHome, []);
  return null;
}

export function App() {
  const route = useRoute();
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW();
  const home = useHomeData(route.name === 'home');
  useLetterCase(route.name);

  switch (route.name) {
    case 'home':
      return (
        <Home
          stars={home?.stars ?? 0}
          testMode={home?.testMode ?? false}
          position={home?.position ?? { stageId: '', setBy: 'auto', ts: 0 }}
          curriculum={curriculum}
          updateReady={updateReady}
          onUpdate={() => updateServiceWorker(true)}
        />
      );
    case 'calm':
      return (
        <main class="screen">
          <Calm onClose={goHome} doneKey="nav.home" />
        </main>
      );
    case 'play': {
      const game = findGame(route.gameId);
      return game ? <PlayScreen game={game} /> : <GoHome />;
    }
    case 'album':
      return <Album />;
    case 'parent':
      return <ParentLocal onBack={goHome} />;
  }
}
