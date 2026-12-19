/**
 * Demo game (dev and test builds only): hear a word, pick its picture from two.
 * It exists to prove the framework; real games start in S11.
 */
import type { Word } from '@parole/content';
import { clip, type PackWord, shuffle } from '@parole/core';
import { Option } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { correctLabeled } from '../demo/taps';
import type { ChildGame, GameViewProps, Round, RoundContext } from '../types';

export interface DemoChoice {
  id: string;
  emoji: string;
  label: string;
}

export interface DemoRound extends Round {
  choices: DemoChoice[];
}

const hasPicture = (w: Word) => w.emoji.trim().length > 0;

export function buildDemoRound(item: Word, { pack, rng }: RoundContext): DemoRound {
  const others = pack.words.filter(
    (w) => w.id !== item.id && hasPicture(w) && w.emoji !== item.emoji,
  );
  const [other] = shuffle(rng, others);
  const options = other ? [item, other] : [item];
  return {
    itemId: item.id,
    correctId: item.id,
    clipIds: { prompt: clip.word(item.id), slow: clip.word(item.id, 'slow') },
    hintKey: 'hint.listenAgain',
    revealText: item.text,
    choices: shuffle(rng, options).map((w) => ({ id: w.id, emoji: w.emoji, label: w.text })),
  };
}

function DemoView({ round, onAnswer }: GameViewProps<DemoRound>) {
  const [shaking, setShaking] = useState<string | undefined>();
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') {
      setShaking(id);
      setTimeout(() => setShaking(undefined), 400);
    }
  };
  return (
    <div class="game-demo">
      <p class="game-question">{t('games.demo.question')}</p>
      <div class="game-options">
        {round.choices.map((c) => (
          <span key={c.id} class={shaking === c.id ? 'shake' : undefined}>
            <Option emoji={c.emoji} label={c.label} onSelect={() => choose(c.id)} />
          </span>
        ))}
      </div>
    </div>
  );
}

export const demoGame: ChildGame<DemoRound> = {
  id: 'demo',
  skill: 'demo',
  track: 'ascolto',
  minStage: 'm-p-l',
  titleKey: 'games.demo.title',
  subtitleKey: 'games.demo.subtitle',
  icon: '🧪',
  allowsPreview: true,
  eligible: (items: readonly PackWord[]) =>
    items.filter((w) => !('emoji' in w) || hasPicture(w as Word)),
  buildRound: buildDemoRound,
  demoTaps: correctLabeled,
  View: DemoView,
};
