/** Capitals or lower case for every word and letter she sees (grade 1 starts with capitals). */
import type { LetterCase } from '../data';
import { tp } from '../i18n';

export interface LettersCardProps {
  letterCase: LetterCase;
  onChange: (c: LetterCase) => void;
  /** True once the choice is stored. */
  saved: boolean;
}

export function LettersCard({ letterCase, onChange, saved }: LettersCardProps) {
  const options: { id: LetterCase; label: string }[] = [
    { id: 'upper', label: tp('letters.upper') },
    { id: 'lower', label: tp('letters.lower') },
  ];
  return (
    <section class="card" aria-labelledby="p-letters">
      <h2 id="p-letters">{tp('letters.title')}</h2>
      <div class="chips">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            class="chip"
            aria-pressed={letterCase === o.id}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p class="note">{tp('letters.help')}</p>
      <p class="note" aria-live="polite">
        {saved ? tp('parent.saved') : ''}
      </p>
    </section>
  );
}
