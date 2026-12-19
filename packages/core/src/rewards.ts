/**
 * Stars and her jar (S22e, agreed with the parents 2026-12-19): rewards for effort, not speed or
 * accuracy.
 *
 * - A star for every round she finishes (`progress.ts`).
 * - `JAR_SIZE` stars fill a jar; a full jar lets her pick a sticker (a prize, not a word).
 * - The app keeps a **mark**: the jars already counted. A pick is owed while her full jars are
 *   past the mark, and picking moves the mark to them, so a pick never piles up into a backlog.
 * - Her first mark (before S22e she may have many full jars): all of them but one, so she gets
 *   one welcome pick.
 * - A clear sets the mark to the jars left, so she neither loses nor gains a pick.
 */

export const JAR_SIZE = 10;

/** Full jars for this many stars. */
export function fullJars(stars: number): number {
  return Math.floor(Math.max(0, stars) / JAR_SIZE);
}

/** Stars in the jar she is filling now (0 to `JAR_SIZE` − 1). */
export function jarFill(stars: number): number {
  return Math.max(0, stars) % JAR_SIZE;
}

/** Rule: her first mark leaves one welcome pick if she already has a full jar. */
export function startMark(stars: number): number {
  return Math.max(0, fullJars(stars) - 1);
}

/** Rule: a pick is owed while her full jars are past the mark. */
export function prizeOwed(stars: number, mark: number): boolean {
  return fullJars(stars) > mark;
}
