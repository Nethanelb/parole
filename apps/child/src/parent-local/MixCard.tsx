/** Practice mix: 3 linked sliders that always add up to 100%, and 3 presets. */
import { tp } from '../i18n';
import { MIX_KEYS, MIX_PRESETS, type MixPercent, type PresetId, presetOf, setShare } from './mix';

export interface MixCardProps {
  mix: MixPercent;
  onChange: (mix: MixPercent) => void;
}

const PRESETS = Object.keys(MIX_PRESETS) as PresetId[];

export function MixCard({ mix, onChange }: MixCardProps) {
  const active = presetOf(mix);
  return (
    <section class="card" aria-labelledby="p-mix">
      <h2 id="p-mix">{tp('mix.title')}</h2>
      <p class="note">{tp('mix.help')}</p>
      {MIX_KEYS.map((key) => (
        <div key={key} class="slider">
          <label for={`p-mix-${key}`}>
            {tp(`mix.${key}`)}: <b>{tp('mix.value', { n: mix[key] })}</b>
          </label>
          <input
            id={`p-mix-${key}`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={mix[key]}
            aria-valuetext={tp('mix.value', { n: mix[key] })}
            onInput={(e) =>
              onChange(setShare(mix, key, Number((e.target as HTMLInputElement).value)))
            }
          />
        </div>
      ))}
      <fieldset class="presets">
        <legend>{tp('mix.presets')}</legend>
        {PRESETS.map((id) => (
          <button
            key={id}
            type="button"
            class="chip"
            lang="it"
            aria-pressed={active === id}
            onClick={() => onChange({ ...MIX_PRESETS[id] })}
          >
            {tp(`mix.${id}`)}{' '}
            <span class="note" lang="en">
              {MIX_KEYS.map((k) => MIX_PRESETS[id][k]).join('/')}
            </span>
          </button>
        ))}
      </fieldset>
    </section>
  );
}
