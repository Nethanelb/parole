import { TapButton } from '@parole/ui';
import { navigate } from '../app/router';
import { type MessageKey, t } from '../i18n';

/** Stand-in for screens built in later sessions (calm corner and games in S10, parent in S16). */
export function Placeholder({ title }: { title: MessageKey }) {
  return (
    <main class="screen">
      <h1>{t(title)}</h1>
      <p>{t('placeholder.soon')}</p>
      <TapButton onClick={() => navigate({ name: 'home' })}>
        <span aria-hidden="true">🏠</span>
        {t('nav.home')}
      </TapButton>
    </main>
  );
}
