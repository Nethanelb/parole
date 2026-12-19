/** What each spoken UI phrase says, per language (keys are core's `UI_CLIP_KEYS`). */
import type { UiClipKey } from '@parole/core';

export const UI_PHRASES: Record<string, Record<UiClipKey, string>> = {
  it: {
    bravissima: 'Bravissima!',
    'ben-fatto': 'Ben fatto!',
    riprova: 'Riprova.',
    ascolta: 'Ascolta.',
    'ancora-una-volta': 'Ancora una volta.',
    respiriamo: 'Respiriamo insieme.',
    inspira: 'Inspira.',
    espira: 'Espira piano.',
    // Matches the calm corner's last screen (child i18n `calm.done`).
    'bravissima-calma': 'Bravissima. Sbagliare è così che si impara.',
    // A full star jar (S22e, child i18n `jar.full` + `prize.title`).
    'scegli-adesivo': 'Il barattolo è pieno! Scegli un adesivo.',
  },
};
