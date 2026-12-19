/** A full jar (S22e): she picks one of 3 stickers for "I miei premi". Spoken, nothing to read. */
import { clip, type UiClipKey } from '@parole/core';
import { TapButton } from '@parole/ui';
import { useEffect, useMemo } from 'preact/hooks';
import { type MessageKey, t } from '../i18n';
import { prizeChoices } from './prizes';

export interface PrizePickProps {
  owned: readonly string[];
  onPick: (sticker: string) => void;
  onClose: () => void;
  /** Plays the spoken "pick a sticker"; a missing clip is fine (the stickers say it all). */
  playClip?: (id: string) => unknown;
  rng?: () => number;
  /** S22g: what is said and shown (a Verifica's sticker isn't a full jar). */
  clipKey?: UiClipKey;
  titleKey?: MessageKey;
  /** The "later" link (a Verifica's sticker is picked there and then). */
  later?: boolean;
}

export function PrizePick({
  owned,
  onPick,
  onClose,
  playClip,
  rng = Math.random,
  clipKey = 'scegli-adesivo',
  titleKey = 'prize.title',
  later = true,
}: PrizePickProps) {
  const choices = useMemo(() => prizeChoices(owned, rng), []);
  useEffect(() => {
    playClip?.(clip.ui(clipKey));
  }, []);
  return (
    <div class="prize-pick" role="dialog" aria-modal="true" aria-labelledby="prize-title">
      <p id="prize-title" class="prize-title">
        <span aria-hidden="true">{titleKey === 'prize.title' ? '🫙✨ ' : '🌟 '}</span>
        {t(titleKey)}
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
      {later ? (
        <button type="button" class="link" onClick={onClose}>
          {t('prize.later')}
        </button>
      ) : null}
    </div>
  );
}
