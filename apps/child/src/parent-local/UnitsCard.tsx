/**
 * "What has her class done?" (S20): the units her class has done, ticked in any order and
 * grouped by block, with ⭐ on this week's. New words come from ⭐ units; the next units in the
 * usual order are previewed. S22g: the ticks say where school is; a line says where she is
 * and how far apart at her pace (her own step moves only by a passed Verifica).
 */
import type { Unit } from '@parole/content';
import type { SchoolUnits } from '@parole/core';
import { useState } from 'preact/hooks';
import { type ParentKey, tp } from '../i18n';
import { type TickResult, toggleNewest, toggleTaught } from './classUnits';

export interface UnitsCardProps {
  units: readonly Unit[];
  school: SchoolUnits;
  onChange: (school: SchoolUnits) => void;
  saved: boolean;
  /** Label of the step her class is on. */
  classLabel: string;
  /** Labels of the next units in the usual order (what is previewed). */
  nextLabels: readonly string[];
  /** "School at X, she is at Y, about N weeks apart" (see `paceLine`). */
  pace?: string;
}

const BLOCKS: readonly Unit['block'][] = ['vowels', 'consonants', 'hard-sounds', 'groups', 'last'];

export function UnitsCard({
  units,
  school,
  onChange,
  saved,
  classLabel,
  nextLabels,
  pace,
}: UnitsCardProps) {
  const [last, setLast] = useState<TickResult | undefined>();
  const taught = new Set(school.taught);
  const newest = new Set(school.newest);
  const label = (id: string) => units.find((u) => u.id === id)?.label ?? id;
  const apply = (result: TickResult) => {
    setLast(result);
    onChange(result.school);
  };

  return (
    <section class="card" aria-labelledby="p-units">
      <h2 id="p-units">{tp('units.title')}</h2>
      <p class="note">{tp('units.help')}</p>
      {BLOCKS.map((block) => {
        const own = units.filter((u) => u.block === block);
        if (own.length === 0) return null;
        return (
          <fieldset key={block} class="units">
            <legend>{tp(`units.block.${block}` as ParentKey)}</legend>
            {own.map((u) => (
              <div key={u.id} class="unit">
                <button
                  type="button"
                  class="chip"
                  aria-pressed={taught.has(u.id)}
                  onClick={() => apply(toggleTaught(units, school, u.id))}
                >
                  <span aria-hidden="true">{taught.has(u.id) ? '✓ ' : ''}</span>
                  <span lang="it">{u.label}</span>
                </button>
                {taught.has(u.id) ? (
                  <button
                    type="button"
                    class="chip star"
                    aria-pressed={newest.has(u.id)}
                    aria-label={tp('units.thisWeek', { unit: u.label })}
                    onClick={() => apply(toggleNewest(units, school, u.id))}
                  >
                    {newest.has(u.id) ? '⭐' : '☆'}
                  </button>
                ) : null}
              </div>
            ))}
          </fieldset>
        );
      })}
      <p class="note" aria-live="polite">
        {last && last.alsoTicked.length > 0
          ? tp('units.alsoTicked', { units: last.alsoTicked.map(label).join(', ') })
          : ''}
        {last && last.alsoUnticked.length > 0
          ? tp('units.alsoUnticked', { units: last.alsoUnticked.map(label).join(', ') })
          : ''}
      </p>
      <p>
        <b>{tp('units.now')}</b> <span lang="it">{classLabel}</span>
      </p>
      <p>
        <b>{tp('units.next')}</b>{' '}
        <span lang="it">
          {nextLabels.length > 0 ? nextLabels.join(' · ') : tp('units.nextNone')}
        </span>
      </p>
      {pace ? (
        <p class="pace" data-testid="units-pace">
          {pace}
        </p>
      ) : null}
      <p class="note">{tp('units.ticksHelp')}</p>
      <p class="note" aria-live="polite">
        {saved ? tp('parent.saved') : ''}
      </p>
    </section>
  );
}
