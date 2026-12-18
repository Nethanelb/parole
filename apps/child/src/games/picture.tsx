/**
 * Draws a round's picture (S22c): an emoji as text, a `pic:<id>` pictogram as an image on a
 * light tile, sized like an emoji (1em of the surrounding font size). Pictures are decorative
 * (`alt=""`), as emoji are `aria-hidden`: the word is named by the buttons where it is not the
 * answer, and must not be read out where it is.
 */
import type { JSX } from 'preact';
import { pictogramUrl } from '../audio/pictures';
import { PICTOGRAM_PREFIX } from './shared';

/** The ARASAAC id of a `pic:` value, else undefined. */
export const pictogramId = (value: string | undefined): string | undefined =>
  value?.startsWith(PICTOGRAM_PREFIX) ? value.slice(PICTOGRAM_PREFIX.length) : undefined;

export function picture(value: string): JSX.Element | string {
  const id = pictogramId(value);
  if (id === undefined) return value;
  return (
    <img
      class="pictogram"
      src={pictogramUrl(id)}
      alt=""
      data-pictogram={id}
      draggable={false}
      decoding="async"
    />
  );
}
