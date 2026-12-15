import type { ComponentChildren } from 'preact';

export interface SlotsProps {
  /** One entry per slot: what fills it, or undefined while it is empty. */
  filled: readonly (ComponentChildren | undefined)[];
  /** Accessible name of the whole row, e.g. "La parola". */
  label: string;
  /** Read out for an empty slot, e.g. "vuoto". */
  emptyLabel: string;
  /** Accessible text of each filled slot, in the same order as `filled`. */
  filledLabels?: readonly (string | undefined)[];
  /** Plays the shake animation (a wrong order); never red. */
  shake?: boolean;
}

/** A row of boxes that tiles fill in order (Costruisci la parola, Dettato). */
export function Slots({ filled, label, emptyLabel, filledLabels, shake }: SlotsProps) {
  return (
    <ol class={`p-slots${shake ? ' shake' : ''}`} aria-label={label}>
      {filled.map((content, i) => {
        const full = content !== undefined;
        return (
          // Slots are positions, so the index is the key.
          <li key={i} class={`p-slot${full ? ' p-slot--full' : ''}`}>
            {full ? (
              <>
                <span aria-hidden="true">{content}</span>
                <span class="p-sr">{filledLabels?.[i] ?? ''}</span>
              </>
            ) : (
              <span class="p-sr">{emptyLabel}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
