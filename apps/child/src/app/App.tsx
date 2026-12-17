import { useRegisterSW } from 'virtual:pwa-register/preact';
import { type CurriculumPosition, canMoveOn, MAX_STEPS_AHEAD, nextStageId } from '@parole/core';
import { useEffect, useState } from 'preact/hooks';
import { Album } from '../album/Album';
import { Calm } from '../calm/Calm';
import { getActivePack, getLearningPlan, getPositions, progressRepo, settingsRepo } from '../data';
import { findGame, GAMES, type StagedPack } from '../games/registry';
import { logEvent } from '../log';
import { ParentLocal } from '../parent-local/ParentLocal';
import { Home, type HomeLevel } from '../screens/Home';
import { homeBars, levelInfo } from '../screens/levelProgress';
import { PlayScreen } from '../session/PlayScreen';
import { applyLetterCase } from './letterCase';
import { navigate, useRoute } from './router';

/** Before the home data loads: no steps, so no game shows yet. */
const NO_STEPS: StagedPack = { curriculum: [], units: [] };

interface HomeData {
  stars: number;
  position: CurriculumPosition;
  /** Her class's steps: which games are open. */
  steps: StagedPack;
  testMode: boolean;
  level: HomeLevel;
}

/**
 * Stars, stage and the bars towards the next level for the home screen, reloaded each time she
 * comes back to it. A bar that went up is remembered, so it never goes back down for her.
 */
async function loadHomeData(): Promise<HomeData> {
  const pack = await getActivePack();
  const [progress, positions, testMode, checkWait, best] = await Promise.all([
    progressRepo.get(),
    getPositions(pack),
    settingsRepo.get('testMode'),
    settingsRepo.get('checkWait'),
    settingsRepo.get('homeBars'),
  ]);
  const position = positions.play;
  const { plan } = await getLearningPlan(pack, progress, { remember: !testMode });
  const canCheck = canMoveOn(
    pack,
    positions.classPos,
    nextStageId(pack, position.stageId),
    plan.sfida,
    MAX_STEPS_AHEAD,
  );
  const info = levelInfo(pack, progress, position, checkWait, GAMES, canCheck);
  const { bars, best: updated } = homeBars(info, best);
  if (updated !== best && !testMode) await settingsRepo.set('homeBars', updated);
  const next = info.next
    ? { label: info.next.label, newGames: info.next.newGames.length }
    : undefined;
  return {
    stars: progress.stars,
    position,
    steps: { curriculum: pack.curriculum, units: pack.units },
    testMode,
    level: { next, bars },
  };
}

function useHomeData(active: boolean): HomeData | undefined {
  const [data, setData] = useState<HomeData | undefined>();
  useEffect(() => {
    if (!active) return;
    let live = true;
    loadHomeData()
      .then((d) => live && setData(d))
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

/** How often a running app asks for a new version (on top of coming back on screen). */
export const UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * The browser only looks for a new version when the page loads, and Android resumes an
 * installed app without reloading it, so "Aggiorna" never showed (S19b). Ask again whenever
 * the app comes back on screen or online, and every hour.
 */
function watchForUpdates(_url: string, registration: ServiceWorkerRegistration | undefined) {
  if (!registration) return;
  const check = () => {
    if (navigator.onLine) void registration.update().catch(() => {});
  };
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, UPDATE_CHECK_MS);
}

export function App() {
  const route = useRoute();
  const {
    needRefresh: [updateReady],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: watchForUpdates });
  const gameId = route.name === 'play' ? route.gameId : undefined;
  useEffect(() => logEvent('screen', { to: route.name, game: gameId }), [route.name, gameId]);
  useEffect(() => {
    if (updateReady) logEvent('update-ready');
  }, [updateReady]);
  const home = useHomeData(route.name === 'home');
  useLetterCase(route.name);

  switch (route.name) {
    case 'home':
      return (
        <Home
          stars={home?.stars ?? 0}
          testMode={home?.testMode ?? false}
          position={home?.position ?? { stageId: '', setBy: 'auto', ts: 0 }}
          pack={home?.steps ?? NO_STEPS}
          level={home?.level}
          updateReady={updateReady}
          onUpdate={() => {
            logEvent('update-applied');
            void updateServiceWorker(true);
          }}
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
