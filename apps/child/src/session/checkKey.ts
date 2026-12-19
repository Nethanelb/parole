import type { Level } from '@parole/core';

/** A game's Sfida key: its step and level (S22g; a failed Sfida waits for one normal session). */
export const checkKey = (stageId: string, level: Level) => `${stageId}@${level}`;
