/**
 * Her star jar (S22e): 10 places that fill with a star per finished round. No numbers for her;
 * the label says how many (for screen readers and parents).
 */
import { JAR_SIZE, jarFill } from '@parole/core';
import { t } from '../i18n';

export function Jar({ stars }: { stars: number }) {
  const fill = jarFill(stars);
  return (
    <span class="jar" role="img" aria-label={t('jar.label', { n: fill, total: JAR_SIZE })}>
      {Array.from({ length: JAR_SIZE }, (_, i) => (
        // Places in the jar, so the index is the key.
        <span key={i} class={`jar-slot${i < fill ? ' on' : ''}`} aria-hidden="true">
          {i < fill ? '⭐' : ''}
        </span>
      ))}
    </span>
  );
}
