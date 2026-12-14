import { loadLanguage } from '@parole/content';
import { isVowel } from '@parole/core';
import { ColoredWord, Stars, TapButton } from '@parole/ui';
import { navigate } from '../app/router';
import { UpdateBanner } from '../app/UpdateBanner';
import { t } from '../i18n';

export interface HomeProps {
  stars: number;
  updateReady: boolean;
  onUpdate: () => void;
}

const italian = loadLanguage('it').language;
const italianVowel = (letter: string) => isVowel(letter, italian);

export function Home({ stars, updateReady, onUpdate }: HomeProps) {
  return (
    <main class="screen">
      {updateReady ? <UpdateBanner onUpdate={onUpdate} /> : null}
      <header class="top">
        <h1>{t('app.title')}</h1>
        <Stars count={stars} label={t('stars.label', { n: stars })} />
      </header>
      <p class="sample-word">
        <ColoredWord text={t('home.sampleWord')} lang="it" isVowel={italianVowel} />
      </p>
      <TapButton class="wide" onClick={() => navigate({ name: 'calm' })}>
        <span aria-hidden="true">🌬️</span>
        {t('home.calm')}
      </TapButton>
    </main>
  );
}
