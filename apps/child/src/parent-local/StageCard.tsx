/**
 * Class stage: which curriculum stage her class is on; decides current and preview words. It is
 * a floor: passing a check ("Sfida") can move her own step ahead, which parents can set back.
 */
import type { CurriculumStage } from '@parole/content';
import { tp } from '../i18n';

export interface StageCardProps {
  curriculum: readonly CurriculumStage[];
  stageId: string;
  onChange: (stageId: string) => void;
  saved: boolean;
  /** Her own step, when checks moved her past the class stage. */
  aheadId?: string;
  onSetBack?: () => void;
}

export function StageCard({
  curriculum,
  stageId,
  onChange,
  saved,
  aheadId,
  onSetBack,
}: StageCardProps) {
  const stages = curriculum.slice().sort((a, b) => a.order - b.order);
  return (
    <section class="card" aria-labelledby="p-stage">
      <h2 id="p-stage">{tp('stage.title')}</h2>
      <label for="p-stage-select">{tp('stage.label')}</label>
      <select
        id="p-stage-select"
        class="field"
        value={stageId}
        onChange={(e) => onChange((e.target as HTMLSelectElement).value)}
      >
        {stages.map((s) => (
          <option key={s.id} value={s.id} lang="it">
            {s.order}. {s.label}
          </option>
        ))}
      </select>
      <p class="note">{tp('stage.help')}</p>
      {aheadId ? (
        <div class="ahead">
          <p>
            <b>{tp('stage.ahead')}</b>{' '}
            <span lang="it">
              {stages.find((s) => s.id === aheadId)?.order}.{' '}
              {stages.find((s) => s.id === aheadId)?.label}
            </span>
          </p>
          <p class="note">{tp('stage.aheadHelp')}</p>
          {onSetBack ? (
            <button type="button" class="chip" onClick={onSetBack}>
              {tp('stage.setBack')}
            </button>
          ) : null}
        </div>
      ) : (
        <p class="note">{tp('stage.checkHelp')}</p>
      )}
      <p class="note" aria-live="polite">
        {saved ? tp('parent.saved') : ''}
      </p>
    </section>
  );
}
