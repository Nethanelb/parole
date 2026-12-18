import type { JSX } from 'preact';

export interface OptionProps {
  /** An emoji, or an element that draws a picture (the child app's pictograms, S22c). */
  emoji?: JSX.Element | string;
  /** Word shown on the card; also the accessible name when present. */
  word?: JSX.Element | string;
  /** Accessible name; required when the card shows only an emoji. */
  label: string;
  selected?: boolean;
  onSelect?: () => void;
}

/** A large answer card with a picture (emoji) and/or a word. */
export function Option({ emoji, word, label, selected, onSelect }: OptionProps) {
  return (
    <button
      type="button"
      class="p-option"
      aria-label={label}
      aria-pressed={selected === undefined ? undefined : selected}
      onClick={onSelect}
    >
      {emoji ? (
        <span class="p-option__emoji" aria-hidden="true">
          {emoji}
        </span>
      ) : null}
      {word ? <span aria-hidden="true">{word}</span> : null}
    </button>
  );
}
