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
    // S22f: the game offered when one rests (child end screen, `rest.offer`).
    'ora-quale-parola': 'Ora giochiamo a Quale parola.',
    'ora-fai-rima': 'Ora giochiamo a Fai rima.',
    'ora-batti-sillabe': 'Ora giochiamo a Batti le sillabe.',
    'ora-treno-sillabe': 'Ora giochiamo con il treno delle sillabe.',
    'ora-robot-parla': 'Ora giochiamo con il robot che parla.',
    'ora-suono-lettera': 'Ora giochiamo con il suono delle lettere.',
    'ora-che-lettera': 'Ora giochiamo a Che lettera.',
    'ora-bdpq': 'Ora giochiamo con le lettere allo specchio.',
    'ora-costruisci-parola': 'Ora costruiamo le parole.',
    'ora-dettato': 'Ora giochiamo al dettato magico.',
    'ora-una-o-due': 'Ora giochiamo a Una o due.',
    'ora-leggi-trova': 'Ora giochiamo a Leggi e trova.',
    'ora-separa-parole': 'Ora separiamo le parole.',
    // S22g: La prima vocale (its question, `games.primaVocale.question`) and her Verifica.
    'ora-prima-vocale': 'Ora giochiamo a La prima vocale.',
    'ora-scatole-suoni': 'Ora giochiamo con le scatole dei suoni.',
    'ora-leggo-capisco': 'Ora giochiamo a Leggo e capisco.',
    'quale-frase': 'Quale frase ha senso?',
    'ora-scrivi-dito': 'Ora scriviamo col dito.',
    'ora-dura-dolce': 'Ora giochiamo a Dura o dolce.',
    // S26: Dura o dolce?'s answers (🪨 and 🍬), said in turn as each button lights up.
    dura: 'Dura.',
    dolce: 'Dolce.',
    'quale-vocale': 'Con quale vocale comincia?',
    'verifica-via': 'Ascolta e scrivi quello che senti.',
    'ok-avanti': 'Ok, avanti!',
    'verifica-adesivo': 'Hai finito! Bravissima. Scegli un adesivo.',
    // The voicing cue after a miss in a contrast round (S23).
    'gola-vibra': 'Metti la mano sulla gola: vibra?',
    // S24: praise for effort on the end screen (child i18n `praise.*`, said and shown the same).
    'lode-riprovato': 'Hai riprovato senza arrenderti.',
    'lode-ascoltato': 'Hai ascoltato ogni suono.',
    'lode-guardato': 'Hai guardato bene ogni lettera.',
    'lode-letto': 'Hai letto con calma.',
    'lode-scritto': 'Hai scritto lettera per lettera.',
    'lode-costruito': 'Hai costruito ogni parola.',
  },
};
