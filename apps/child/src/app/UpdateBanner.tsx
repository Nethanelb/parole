import { TapButton } from '@parole/ui';
import { t } from '../i18n';

export interface UpdateBannerProps {
  onUpdate: () => void;
}

/** Gentle "new version" banner. Only the home screen shows it, never a game. */
export function UpdateBanner({ onUpdate }: UpdateBannerProps) {
  return (
    <div class="update-banner" role="status">
      <span>{t('update.message')}</span>
      <TapButton variant="primary" onClick={onUpdate}>
        {t('update.action')}
      </TapButton>
    </div>
  );
}
