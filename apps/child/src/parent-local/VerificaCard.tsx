/**
 * Her Verifica (S22g), for the parents: start one with her, see each one's score, the items
 * she missed and the date (she never sees a score), her own step against the class's, and
 * set her step back if it moved too soon.
 */

import type { VerificaResult } from '@parole/core';
import { TapButton } from '@parole/ui';
import { tp } from '../i18n';

export interface VerificaCardProps {
  results: readonly VerificaResult[];
  /** Her own step's label, and the class's. */
  herLabel: string;
  classLabel: string;
  /** "About N weeks apart at this pace", already worded (see `paceLine`). */
  pace: string;
  /** An item's label (a letter or a word). */
  itemLabel: (id: string) => string;
  onStart: () => void;
  /** Undefined at the first step (nothing to set back). */
  onSetBack?: () => void;
  saved?: boolean;
}

const day = (ts: number) =>
  new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** The newest Verifiche shown. */
export const SHOWN = 6;

export function VerificaCard(props: VerificaCardProps) {
  const shown = props.results.slice(-SHOWN).reverse();
  return (
    <section class="card" aria-labelledby="p-verifica">
      <h2 id="p-verifica">{tp('verifica.title')}</h2>
      <p class="note">{tp('verifica.help')}</p>
      <p>
        <b>{tp('verifica.her')}</b> <span lang="it">{props.herLabel}</span>
        <br />
        <b>{tp('verifica.class')}</b> <span lang="it">{props.classLabel}</span>
      </p>
      <p data-testid="verifica-pace">{props.pace}</p>
      <TapButton variant="primary" data-verifica-start onClick={props.onStart}>
        <span aria-hidden="true">🎯 </span>
        {tp('verifica.start')}
      </TapButton>
      {shown.length > 0 ? (
        <ul class="verifica-results" data-testid="verifica-results">
          {shown.map((r) => (
            <li key={r.ts}>
              <b>{day(r.ts)}</b>:{' '}
              {tp(r.passed ? 'verifica.passed' : 'verifica.notPassed', {
                right: r.right,
                total: r.total,
              })}
              {r.nextTotal > 0
                ? ` ${tp('verifica.nextScore', { right: r.nextRight, total: r.nextTotal })}`
                : ''}
              {r.missed.length > 0 ? (
                <>
                  {' '}
                  {tp('verifica.missed')}{' '}
                  <span lang="it">{r.missed.map(props.itemLabel).join(', ')}</span>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p class="note">{tp('verifica.none')}</p>
      )}
      {props.onSetBack ? (
        <button type="button" class="chip" onClick={props.onSetBack}>
          {tp('verifica.setBack')}
        </button>
      ) : null}
      <p class="note" aria-live="polite">
        {props.saved ? tp('parent.saved') : ''}
      </p>
    </section>
  );
}
