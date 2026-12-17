/**
 * "Her frontier and the class" (S22): what the class has done against what is solid for her,
 * the gap in plain words, and why new material comes the way it does. For the parents only; the
 * child's screens never show any of this. Neutral wording: a practice aid, not an assessment.
 */
import type { LearningPlan } from '@parole/core';
import { type ParentKey, tp } from '../i18n';

export interface FrontierCardProps {
  plan: Pick<LearningPlan, 'mode' | 'focus' | 'previewUnits' | 'pace' | 'reasons'>;
  /** Labels, in her class's order. */
  taught: readonly string[];
  assumed: readonly string[];
  hers: readonly string[];
  gap: readonly string[];
  unmeasured: readonly string[];
  unitLabel: (id: string) => string;
  /** The ticks are old: ask which letter this week. `never`: a parent never set them. */
  stale: false | 'old' | 'never';
  wideGapNote: boolean;
}

function List({
  label,
  ids,
  unitLabel,
}: {
  label: string;
  ids: readonly string[];
  unitLabel: (id: string) => string;
}) {
  return (
    <p>
      <b>{label}</b> <span lang="it">{ids.map(unitLabel).join(', ')}</span>
    </p>
  );
}

export function FrontierCard(props: FrontierCardProps) {
  const { plan, unitLabel } = props;
  const reasons = plan.reasons.map((r) => tp(`frontier.reason.${r}` as ParentKey)).join('; ');
  const planText =
    plan.mode === 'consolidate' && plan.focus
      ? tp('frontier.planConsolidate', { unit: unitLabel(plan.focus) })
      : plan.previewUnits.length > 0
        ? tp('frontier.planGrow', { units: plan.previewUnits.map(unitLabel).join(', ') })
        : tp('frontier.planGrowNone');
  const paceText =
    plan.pace === 'slow'
      ? tp('frontier.paceSlow', { reasons })
      : plan.pace === 'fast'
        ? tp('frontier.paceFast')
        : tp('frontier.paceNormal');
  return (
    <section class="card" aria-labelledby="p-frontier" data-testid="frontier">
      <h2 id="p-frontier">{tp('frontier.title')}</h2>
      {props.stale ? (
        <p class="notice" data-testid="frontier-stale">
          {tp(props.stale === 'never' ? 'frontier.staleNever' : 'frontier.stale')}
        </p>
      ) : null}
      <List label={tp('frontier.taught')} ids={props.taught} unitLabel={unitLabel} />
      {props.assumed.length > 0 ? (
        <List label={tp('frontier.assumed')} ids={props.assumed} unitLabel={unitLabel} />
      ) : null}
      {props.hers.length > 0 ? (
        <List label={tp('frontier.hers')} ids={props.hers} unitLabel={unitLabel} />
      ) : (
        <p>{tp('frontier.hersNone')}</p>
      )}
      {props.gap.length > 0 ? (
        <List label={tp('frontier.gap')} ids={props.gap} unitLabel={unitLabel} />
      ) : (
        <p>{tp('frontier.gapNone')}</p>
      )}
      {props.unmeasured.length > 0 ? (
        <List label={tp('frontier.unmeasured')} ids={props.unmeasured} unitLabel={unitLabel} />
      ) : null}
      <p data-testid="frontier-plan">
        <b>{planText}</b>
      </p>
      <p data-testid="frontier-pace">{paceText}</p>
      {props.wideGapNote ? (
        <p class="notice" data-testid="frontier-wide">
          {tp('frontier.wideGap')}
        </p>
      ) : null}
      <p class="note">{tp('frontier.help')}</p>
    </section>
  );
}
