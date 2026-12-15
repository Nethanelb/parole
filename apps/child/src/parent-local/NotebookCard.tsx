/** Notebook words typed by hand (photo reading comes in M2). They become current practice. */
import type { CurriculumStage } from '@parole/content';
import { TapButton } from '@parole/ui';
import { useState } from 'preact/hooks';
import type { NotebookWord } from '../data';
import { tp } from '../i18n';
import { EMOJI_CHOICES, toNotebookWord } from './notebook';
import { suggestSyllables } from './syllables';

export interface NotebookCardProps {
  words: readonly NotebookWord[];
  curriculum: readonly CurriculumStage[];
  onAdd: (word: NotebookWord) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

export function NotebookCard({ words, curriculum, onAdd, onRemove }: NotebookCardProps) {
  const [word, setWord] = useState('');
  const [syllables, setSyllables] = useState('');
  // Syllables follow the word until the parent edits them.
  const [syllablesEdited, setSyllablesEdited] = useState(false);
  const [emoji, setEmoji] = useState('');
  const [wrote, setWrote] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (e: Event) => {
    e.preventDefault();
    const result = toNotebookWord({ word, syllables, emoji, wrote }, curriculum);
    if (!result.ok) {
      setMessage(tp(`notebook.${result.error}`));
      return;
    }
    await onAdd(result.word);
    setMessage(tp('notebook.added', { word: result.word.text }));
    setWord('');
    setSyllables('');
    setSyllablesEdited(false);
    setEmoji('');
    setWrote('');
  };

  return (
    <section class="card" aria-labelledby="p-notebook">
      <h2 id="p-notebook">{tp('notebook.title')}</h2>
      <p class="note">{tp('notebook.help')}</p>
      <form class="notebook-form" onSubmit={(e) => void submit(e)}>
        <label for="nb-word">{tp('notebook.word')}</label>
        <input
          id="nb-word"
          class="field"
          lang="it"
          autoComplete="off"
          autoCapitalize="none"
          value={word}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            setWord(v);
            if (!syllablesEdited) setSyllables(suggestSyllables(v).join('-'));
          }}
        />
        <label for="nb-syl">{tp('notebook.syllables')}</label>
        <input
          id="nb-syl"
          class="field"
          lang="it"
          autoComplete="off"
          autoCapitalize="none"
          value={syllables}
          onInput={(e) => {
            setSyllables((e.target as HTMLInputElement).value);
            setSyllablesEdited(true);
          }}
        />
        <fieldset class="emoji-pick">
          <legend>{tp('notebook.emoji')}</legend>
          <label class="emoji-choice emoji-none">
            <input
              type="radio"
              name="nb-emoji"
              value=""
              checked={emoji === ''}
              onChange={() => setEmoji('')}
            />
            <span>{tp('notebook.noEmoji')}</span>
          </label>
          {EMOJI_CHOICES.map((e) => (
            <label key={e} class="emoji-choice">
              <input
                type="radio"
                name="nb-emoji"
                value={e}
                checked={emoji === e}
                onChange={() => setEmoji(e)}
              />
              <span>{e}</span>
            </label>
          ))}
        </fieldset>
        <label for="nb-wrote">{tp('notebook.wrote')}</label>
        <input
          id="nb-wrote"
          class="field"
          lang="it"
          autoComplete="off"
          autoCapitalize="none"
          value={wrote}
          onInput={(e) => setWrote((e.target as HTMLInputElement).value)}
        />
        <TapButton type="submit" variant="primary">
          {tp('notebook.add')}
        </TapButton>
        <p class="note" aria-live="polite">
          {message}
        </p>
      </form>
      {words.length > 0 ? (
        <>
          <p>{tp('notebook.list')}</p>
          <ul class="nb-list">
            {words.map((w) => (
              <li key={w.id}>
                <span aria-hidden="true">{w.emoji || '🔤'}</span>{' '}
                <span lang="it">{w.syllables.join('-')}</span>
                {w.wrote ? <small> {tp('notebook.wroteNote', { wrote: w.wrote })}</small> : null}
                <button
                  type="button"
                  class="link"
                  aria-label={tp('notebook.remove', { word: w.text })}
                  onClick={() => void onRemove(w.id)}
                >
                  {tp('notebook.removeShort')}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p class="note">{tp('notebook.none')}</p>
      )}
    </section>
  );
}
