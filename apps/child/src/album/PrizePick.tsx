/** A full jar (S22e): she picks one of 3 stickers for "I miei premi". Spoken, nothing to read. */
import { clip } from '@parole/core';
import { TapButton } from '@parole/ui';
import { useEffect, useMemo } from 'preact/hooks';
import { t } from '../i18n';
import { prizeChoices } from './prizes';

export interface PrizePickProps {
  owned: readonly string[];
  onPick: (sticker: string) => void;
  onClose: () => void;
  /** Plays the spoken "pick a sticker"; a missing clip is fine (the stickers say it all). */
  playClip?: (id: string) => unknown;
  rng?: () => number;
}

export function PrizePick({ owned, onPick, onClose, playClip, rng = Math.random }: PrizePickProps) {
  const choices = useMemo(() => prizeChoices(owned, rng), []);
  useEffect(() => {
    playClip?.(clip.ui('scegli-adesivo'));
  }, []);
  return (
    <div class="prize-pick" role="dialog" aria-modal="true" aria-labelledby="prize-title">
      <p id="prize-title" class="prize-title">
        <span aria-hidden="true">🫙✨ </span>
        {t('prize.title')}
      </p>
      <div class="prize-choices">
        {choices.map((s) => (
          <TapButton
            key={s}
            class="prize-choice"
            aria-label={t('prize.choice', { sticker: s })}
            onClick={() => onPick(s)}
          >
            <span aria-hidden="true">{s}</span>
          </TapButton>
        ))}
      </div>
      <button type="button" class="link" onClick={onClose}>
        {t('prize.later')}
      </button>
    </div>
  );
}
