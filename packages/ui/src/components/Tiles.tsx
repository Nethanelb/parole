import type { ComponentChildren } from 'preact';

export interface Tile {
  id: string;
  content: ComponentChildren;
  /** Accessible name of the tile. */
  label: string;
  /** Already placed in a slot: shown but not tappable. */
  used?: boolean;
}

export interface TilesProps {
  tiles: readonly Tile[];
  onPick: (id: string) => void;
  /** Accessible name of the group, e.g. "Le sillabe". */
  label: string;
}

/** Large tappable tiles (syllables, letters) that fill `<Slots>`. */
export function Tiles({ tiles, onPick, label }: TilesProps) {
  return (
    <fieldset class="p-tiles" aria-label={label}>
      {tiles.map((tile) => (
        <button
          key={tile.id}
          type="button"
          class="p-tile"
          aria-label={tile.label}
          disabled={tile.used}
          onClick={() => onPick(tile.id)}
        >
          <span aria-hidden="true">{tile.content}</span>
        </button>
      ))}
    </fieldset>
  );
}
