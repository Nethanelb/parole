import { loadLanguage } from '@parole/content';
import { clip, isVowel } from '@parole/core';
import { ColoredWord, Stars, TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import { navigate } from '../app/router';
import { UpdateBanner } from '../app/UpdateBanner';
import { type PlayResult, PreloadBar, player } from '../audio';
import { t } from '../i18n';

export interface HomeProps {
  stars: number;
  updateReady: boolean;
  onUpdate: () => void;
}

const italian = loadLanguage('it').language;
const italianVowel = (letter: string) => isVowel(letter, italian);

export function Home({ stars, updateReady, onUpdate }: HomeProps) {
  // The last play result, exposed as data-audio for the offline e2e test.
  const [heard, setHeard] = useState<PlayResult | undefined>();
  const word = t('home.sampleWord');
  return (
    <main class="screen">
      {updateReady ? <UpdateBanner onUpdate={onUpdate} /> : null}
      <header class="top">
        <h1>{t('app.title')}</h1>
        <Stars count={stars} label={t('stars.label', { n: stars })} />
      </header>
      <PreloadBar />
      <div class="sample">
        <p class="sample-word">
          <ColoredWord text={word} lang="it" isVowel={italianVowel} />
        </p>
        <TapButton
          aria-label={t('home.listen')}
          data-audio={heard}
          onClick={() => void player.play(clip.word(word)).then(setHeard)}
        >
          <span aria-hidden="true">🔊</span>
        </TapButton>
      </div>
      <TapButton class="wide" onClick={() => navigate({ name: 'calm' })}>
        <span aria-hidden="true">🌬️</span>
        {t('home.calm')}
      </TapButton>
    </main>
  );
}
