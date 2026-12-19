/**
 * Fai rima by ear (S22f): her word's picture, then the choices' pictures, each lighting up while
 * its word is said (`saying`). No written word until she has found the rhyme: then both words
 * show with the ending they share.
 */
import { ColoredWord, Option } from '@parole/ui';
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { italianVowel } from '../../session/lang';
import { picture } from '../picture';
import { useShake } from '../shared';
import type { GameViewProps } from '../types';
import type { FaiRimaRound } from './round';

/** A word with its rhyming ending in a box. */
function Rhymed({ text, ending }: { text: string; ending: string }) {
  const cut = text.length - ending.length;
  return (
    <span class="rhyme-word">
      <ColoredWord text={text.slice(0, cut)} lang="it" isVowel={italianVowel} />
      <span class="rhyme-end">
        <ColoredWord text={text.slice(cut)} lang="it" isVowel={italianVowel} />
      </span>
    </span>
  );
}

export function FaiRimaView({ round, onAnswer, saying }: GameViewProps<FaiRimaRound>) {
  const [shaking, shake] = useShake();
  const [won, setWon] = useState(false);
  const choose = (id: string) => {
    if (onAnswer(id) === 'retry') shake(id);
    else setWon(true);
  };
  const answer = round.choices.find((c) => c.id === round.correctId);
  return (
    <div class="game-fai-rima">
      <p class="p-sr">{t('games.fai-rima.question', { word: round.target.label })}</p>
      <div class={`target${saying === 0 ? ' saying' : ''}`}>
        <div class="pic" role="img" aria-label={round.target.label}>
          {picture(round.target.emoji)}
        </div>
        <span class="rhyme-ear" aria-hidden="true">
          🎵
        </span>
      </div>
      {won && answer ? (
        <p class="rhyme-pair" lang="it">
          <Rhymed text={round.rhyme.target} ending={round.rhyme.ending} />
          <span aria-hidden="true"> · </span>
          <Rhymed text={round.rhyme.answer} ending={round.rhyme.ending} />
        </p>
      ) : null}
      <div class="game-options">
        {round.choices.map((c, i) => (
          <span
            key={c.id}
            class={
              [shaking === c.id ? 'shake' : '', saying === i + 1 ? 'saying' : '']
                .filter(Boolean)
                .join(' ') || undefined
            }
          >
            <Option emoji={picture(c.emoji)} label={c.label} onSelect={() => choose(c.id)} />
          </span>
        ))}
      </div>
    </div>
  );
}
