import { t } from './i18n';

export function App() {
  return (
    <main class="screen">
      <h1>{t('app.title')}</h1>
      <p>{t('app.comingSoon')}</p>
      <p>{t('app.disclaimer')}</p>
    </main>
  );
}
