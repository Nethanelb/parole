/**
 * Loads what a session needs (pack, progress, settings), plans it with core's `buildSession`
 * and hands it to the runner. Storage and audio are wired in here, never in the games.
 */
import type { LessonPack } from '@parole/content';
import {
  buildSession,
  createRng,
  type PlannedRound,
  type Progress,
  type Rng,
  sessionWentBadly,
} from '@parole/core';
import { useEffect, useState } from 'preact/hooks';
import { navigate } from '../app/router';
import { player } from '../audio';
import { attemptsRepo, getActivePack, getHardWords, progressRepo, settingsRepo } from '../data';
import type { AnyGame, PlayClip, PlaySequence } from '../games/types';
import { t } from '../i18n';
import { type AttemptDraft, SessionRunner } from './SessionRunner';

export interface Loaded {
  pack: LessonPack;
  progress: Progress;
  plan: PlannedRound[];
  rng: Rng;
  ids: { childId: string; deviceId: string };
}

const playClip: PlayClip = (id) => player.play(id);
const playSequence: PlaySequence = (ids, gapMs) => player.playSequence(ids, gapMs);

/** Plans a session of `game` from what is stored (also the e2e test hook, see `testHooks.ts`). */
export async function loadSession(
  game: AnyGame,
  seed = Math.floor(Math.random() * 2 ** 32),
): Promise<Loaded> {
  const [pack, progress, position, mix, struggled, ids, hard] = await Promise.all([
    getActivePack(),
    progressRepo.get(),
    settingsRepo.get('position'),
    settingsRepo.get('mix'),
    settingsRepo.get('lastSessionStruggled'),
    settingsRepo.ids(),
    getHardWords(),
  ]);
  const rng = createRng(seed);
  const plan = buildSession({
    pack,
    progress,
    position,
    mix,
    game,
    rng,
    lastSessionStruggled: struggled,
    hard,
  });
  return { pack, progress, plan, rng, ids };
}

export function PlayScreen({ game }: { game: AnyGame }) {
  const [session, setSession] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | undefined>();

  useEffect(() => {
    let live = true;
    setLoaded(undefined);
    // Sessions alternate the voice of words and sentences (Palmira, Isabella, …).
    player.nextVoice();
    loadSession(game)
      .then((l) => live && setLoaded(l))
      .catch((error: unknown) => {
        console.warn('[parole] could not start the session', error);
        navigate({ name: 'home' });
      });
    return () => {
      live = false;
    };
  }, [game, session]);

  if (!loaded) {
    return (
      <main class="screen">
        <p>{t('session.loading')}</p>
      </main>
    );
  }

  const { pack, ids } = loaded;
  const record = (draft: AttemptDraft) =>
    attemptsRepo.add({
      id: crypto.randomUUID(),
      ...ids,
      ts: Date.now(),
      packVersion: pack.version,
      ...draft,
    });

  return (
    <SessionRunner
      key={session}
      game={game}
      pack={pack}
      plan={loaded.plan}
      progress={loaded.progress}
      rng={loaded.rng}
      record={record}
      playClip={playClip}
      playSequence={playSequence}
      onFinish={(firstTries) => {
        void settingsRepo
          .set('lastSessionStruggled', sessionWentBadly(firstTries))
          .catch((error: unknown) => console.warn('[parole] could not save settings', error));
      }}
      onAgain={() => setSession((n) => n + 1)}
      onMenu={() => navigate({ name: 'home' })}
    />
  );
}
