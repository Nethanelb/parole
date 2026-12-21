/**
 * Learning or memorising? (S26d). For the parents: the games she may be answering by heart, the
 * words she got right in games but missed in her last Verifica, her sessions of each open game
 * this week (a game she avoids shows 0), and when the next Verifica comes. The rules are core's
 * (`memorising.ts`, `verifica.ts`).
 */
import type { MemorisedGame } from '@parole/core';
import { type MessageKey, t, tp } from '../i18n';

export interface MemoGameRow {
  id: string;
  titleKey: MessageKey;
  sessions: number;
}

export interface MemoCardProps {
  memorised: readonly MemorisedGame[];
  /** Words right in games but missed in her last Verifica, as labels. */
  gapWords: readonly string[];
  games: readonly MemoGameRow[];
  /** Days until the next Verifica (0: due now), undefined before her first one. */
  verificaInDays: number | undefined;
  titleOf: (gameId: string) => string;
  /** Home's rules (Verifica first, her turn's game first); undefined while loading. */
  rules: boolean | undefined;
  onRules: (on: boolean) => void;
}

export function MemoCard({
  memorised,
  gapWords,
  games,
  verificaInDays,
  titleOf,
  rules,
  onRules,
}: MemoCardProps) {
  return (
    <section class="card" aria-labelledby="p-memo">
      <h2 id="p-memo">{tp('memo.title')}</h2>
      {memorised.length === 0 ? (
        <p data-testid="memo-games">{tp('memo.none')}</p>
      ) : (
        <ul data-testid="memo-games">
          {memorised.map((m) => (
            <li key={m.gameId}>
              <b>{titleOf(m.gameId)}</b>:{' '}
              {tp('memo.game', {
                answers: m.answers,
                items: m.items,
                pct: Math.round(m.accuracy * 100),
              })}
            </li>
          ))}
        </ul>
      )}
      {gapWords.length > 0 ? (
        <p data-testid="memo-gap">
          {tp('memo.gap')} <b>{gapWords.join(', ')}</b>
        </p>
      ) : null}
      <p data-testid="memo-next">
        {verificaInDays === undefined
          ? tp('memo.nextNone')
          : verificaInDays === 0
            ? tp('memo.nextNow')
            : tp('memo.nextIn', { n: verificaInDays })}
      </p>
      <h3>{tp('memo.weekTitle')}</h3>
      <ul class="memo-week" data-testid="memo-week">
        {games.map((g) => (
          <li key={g.id} data-avoided={g.sessions === 0 ? 'yes' : 'no'}>
            {t(g.titleKey)}: {g.sessions === 0 ? tp('memo.zero') : g.sessions}
          </li>
        ))}
      </ul>
      <p class="note">{tp('memo.help')}</p>
      {rules === undefined ? null : (
        <p>
          {tp('memo.rules')}
          <br />
          <button
            type="button"
            class="chip"
            data-testid="home-rules"
            aria-pressed={rules}
            onClick={() => onRules(!rules)}
          >
            {rules ? tp('memo.rulesOn') : tp('memo.rulesOff')}
          </button>
        </p>
      )}
    </section>
  );
}
