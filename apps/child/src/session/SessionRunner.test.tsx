import { loadLanguage } from '@parole/content';
import { type Attempt, computeProgress, createRng, type PlannedRound } from '@parole/core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChildGame, GameViewProps, Round } from '../games/types';
import { type AttemptDraft, SessionRunner, type SessionRunnerProps } from './SessionRunner';

const pack = loadLanguage('it');

afterEach(cleanup);

/** A game with a "right" and a "wrong" button, showing which word the round is about. */
const fakeGame: ChildGame<Round> = {
  id: 'demo',
  skill: 'demo',
  track: 'ascolto',
  minStage: 'm-p-l',
  titleKey: 'games.demo.title',
  subtitleKey: 'games.demo.subtitle',
  icon: '🧪',
  allowsPreview: true,
  eligible: (items) => items.slice(),
  buildRound: (item) => ({
    itemId: item.id,
    correctId: 'right',
    clipIds: { prompt: `p/${item.id}`, slow: `s/${item.id}` },
    hintKey: 'hint.listenAgain',
    revealText: item.text,
  }),
  View: ({ round, onAnswer }: GameViewProps<Round>) => (
    <div>
      <p data-testid="item">{round.itemId}</p>
      <button type="button" onClick={() => onAnswer('right')}>
        right
      </button>
      <button type="button" onClick={() => onAnswer('wrong')}>
        wrong
      </button>
    </div>
  ),
};

function setup(
  plan: PlannedRound[],
  history: Attempt[] = [],
  game: ChildGame<Round> = fakeGame,
  check = false,
  extra: Partial<SessionRunnerProps> = {},
) {
  const drafts: AttemptDraft[] = [];
  const played: string[] = [];
  const onFinish = vi.fn();
  let n = 0;
  const record = async (draft: AttemptDraft) => {
    drafts.push(draft);
    const rows: Attempt[] = drafts.map((d, i) => ({
      id: `t${i}`,
      deviceId: 'd',
      childId: 'c',
      ts: 1000 + i,
      packVersion: 1,
      ...d,
    }));
    n += 1;
    return computeProgress([...history, ...rows]);
  };
  render(
    <SessionRunner
      game={game}
      pack={pack}
      plan={plan}
      progress={computeProgress(history)}
      rng={createRng(1)}
      record={record}
      playClip={async (id, opts) => {
        played.push(opts?.slow ? `${id} (slow)` : id);
        return 'played';
      }}
      onFinish={onFinish}
      onAgain={vi.fn()}
      onMenu={vi.fn()}
      pauseMs={0}
      check={check}
      {...extra}
    />,
  );
  return { drafts, played, onFinish, writes: () => n };
}

const round = (itemId: string, role: PlannedRound['role'] = 'current'): PlannedRound => ({
  itemId,
  role,
  gameId: role === 'meet' ? 'meet' : 'demo',
});

const item = () => screen.getByTestId('item').textContent;

describe('SessionRunner', () => {
  it('plays every round, records one attempt per round and meet, and ends on Bravissima', async () => {
    const { drafts, played, onFinish } = setup([
      round('mano', 'surewin'),
      round('pane', 'meet'),
      round('pane', 'preview'),
      round('luna', 'surewin'),
    ]);
    expect(item()).toBe('mano');
    fireEvent.click(screen.getByText('right'));
    expect(await screen.findByRole('img', { name: 'Una stella!' })).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: /Ho capito/ }));
    await waitFor(() => expect(item()).toBe('pane'));
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    fireEvent.click(screen.getByText('right'));

    expect(await screen.findByRole('heading', { name: 'Bravissima!' })).toBeTruthy();
    expect(drafts.map((d) => [d.itemId, d.role, d.gameId, d.correctFirstTry])).toEqual([
      ['mano', 'surewin', 'demo', true],
      ['pane', 'meet', 'meet', true],
      ['pane', 'preview', 'demo', true],
      ['luna', 'surewin', 'demo', true],
    ]);
    expect(onFinish).toHaveBeenCalledWith([true, true, true]);
    expect(played).toContain('p/mano');
    expect(played).toContain('it/ui/bravissima');
    // Praise for effort (S24): said after "Bravissima!" and written as it is said.
    await waitFor(() =>
      expect(played.indexOf('it/ui/lode-ascoltato')).toBeGreaterThan(
        played.indexOf('it/ui/bravissima'),
      ),
    );
    expect(screen.getByText('Hai ascoltato ogni suono.')).toBeTruthy();
    // One star per finished round (S22e): mano, the meet, pane and luna.
    expect(screen.getByText('Hai finito! Stelle di oggi: 4')).toBeTruthy();
  });

  it('waits for the win sound to end before the next round (S19b: "ca-mi-cia" was cut)', async () => {
    let endWin: (r: 'played') => void = () => {};
    const game: ChildGame<Round> = {
      ...fakeGame,
      buildRound: (it, ctx) => ({ ...fakeGame.buildRound(it, ctx), winClipIds: ['w/syl'] }),
    };
    render(
      <SessionRunner
        game={game}
        pack={pack}
        plan={[round('mano'), round('pane')]}
        progress={computeProgress([])}
        rng={createRng(1)}
        record={async () => computeProgress([])}
        playClip={(id) =>
          id === 'w/syl'
            ? new Promise((r) => {
                endWin = r;
              })
            : Promise.resolve('played')
        }
        onFinish={vi.fn()}
        onAgain={vi.fn()}
        onMenu={vi.fn()}
        pauseMs={0}
      />,
    );
    fireEvent.click(screen.getByText('right'));
    await new Promise((r) => setTimeout(r, 50));
    expect(item()).toBe('mano');
    endWin('played');
    await waitFor(() => expect(item()).toBe('pane'));
  });

  it("shows the game's demo first when asked, and says nothing over it", async () => {
    const played: string[] = [];
    const onHowToDone = vi.fn();
    const game: ChildGame<Round> = {
      ...fakeGame,
      HowTo: ({ onDone }) => (
        <button type="button" onClick={onDone}>
          demo
        </button>
      ),
    };
    render(
      <SessionRunner
        game={game}
        pack={pack}
        plan={[round('mano')]}
        progress={computeProgress([])}
        rng={createRng(1)}
        record={async () => computeProgress([])}
        playClip={async (id) => {
          played.push(id);
          return 'played';
        }}
        onFinish={vi.fn()}
        onAgain={vi.fn()}
        onMenu={vi.fn()}
        pauseMs={0}
        showHowTo
        onHowToDone={onHowToDone}
      />,
    );
    expect(screen.queryByTestId('item')).toBeNull();
    expect(played).toEqual([]);
    fireEvent.click(screen.getByText('demo'));
    expect(onHowToDone).toHaveBeenCalledOnce();
    expect(item()).toBe('mano');
    await waitFor(() => expect(played).toEqual(['p/mano']));
  });

  it('a lesson game offers 📖 the lesson again or ▶️ play when the lesson is not due', async () => {
    const played: string[] = [];
    const game: ChildGame<Round> = {
      ...fakeGame,
      lesson: true,
      HowTo: ({ onDone }) => (
        <button type="button" onClick={onDone}>
          lesson
        </button>
      ),
    };
    const props = {
      game,
      pack,
      plan: [round('mano')],
      progress: computeProgress([]),
      rng: createRng(1),
      record: async () => computeProgress([]),
      playClip: async (id: string) => {
        played.push(id);
        return 'played' as const;
      },
      onFinish: vi.fn(),
      onAgain: vi.fn(),
      onMenu: vi.fn(),
      pauseMs: 0,
    };
    // Review: the lesson, then the first round.
    render(<SessionRunner {...props} />);
    expect(screen.queryByTestId('item')).toBeNull();
    expect(played).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: /Ripassa la lezione/ }));
    fireEvent.click(screen.getByText('lesson'));
    expect(item()).toBe('mano');
    await waitFor(() => expect(played).toEqual(['p/mano']));
    cleanup();
    // Play: straight to the first round.
    played.length = 0;
    render(<SessionRunner {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /Gioca/ }));
    expect(item()).toBe('mano');
    await waitFor(() => expect(played).toEqual(['p/mano']));
    // Due (first time): the lesson itself, no choice.
    cleanup();
    render(<SessionRunner {...props} showHowTo />);
    expect(screen.queryByRole('button', { name: /Ripassa la lezione/ })).toBeNull();
    expect(screen.getByText('lesson')).toBeTruthy();
  });

  it('a missing clip shows 🔇, never the word: in a round it is the answer (S19b)', async () => {
    render(
      <SessionRunner
        game={fakeGame}
        pack={pack}
        plan={[round('mano')]}
        progress={computeProgress([])}
        rng={createRng(1)}
        record={async () => computeProgress([])}
        playClip={async () => 'missing'}
        onFinish={vi.fn()}
        onAgain={vi.fn()}
        onMenu={vi.fn()}
        pauseMs={0}
      />,
    );
    expect(await screen.findByRole('img', { name: "Il suono non c'è" })).toBeTruthy();
    // The fallback holds only 🔇 (the fake game itself prints its item id).
    expect(document.querySelector('.word-fallback')?.textContent).toBe('🔇');
  });

  it('gives a hint and a retry after a wrong answer; only the first try counts', async () => {
    const { drafts, played } = setup([round('mano'), round('pane')]);
    fireEvent.click(screen.getByText('wrong'));
    expect(screen.getByText('Quasi! Ascolta ancora.')).toBeTruthy();
    expect(played).toContain('s/mano (slow)');
    fireEvent.click(screen.getByText('wrong'));
    expect(screen.getByText('Riprova, piano.')).toBeTruthy();
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('pane'));
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({
      itemId: 'mano',
      correctFirstTry: false,
      wrongChoice: 'wrong',
    });
    expect(drafts[0]?.responseMs).toBeGreaterThanOrEqual(0);
  });

  it('a skip (keyboard "Fatto", S26) moves on unscored; a miss made before it still counts', async () => {
    const skipping: ChildGame<Round> = {
      ...fakeGame,
      View: ({ round, onAnswer, onSkip }: GameViewProps<Round>) => (
        <div>
          <p data-testid="item">{round.itemId}</p>
          <button type="button" onClick={() => onAnswer('wrong')}>
            wrong
          </button>
          <button type="button" onClick={() => onSkip?.()}>
            skip
          </button>
        </div>
      ),
    };
    const { drafts } = setup([round('mano'), round('pane'), round('luna')], [], skipping);
    fireEvent.click(screen.getByText('skip'));
    await waitFor(() => expect(item()).toBe('pane'));
    expect(drafts).toHaveLength(0);
    fireEvent.click(screen.getByText('wrong'));
    fireEvent.click(screen.getByText('skip'));
    await waitFor(() => expect(item()).toBe('luna'));
    expect(drafts).toEqual([expect.objectContaining({ itemId: 'pane', correctFirstTry: false })]);
  });

  it('fills the hint and plays its clips in order after a first wrong answer', async () => {
    const game: ChildGame<Round> = {
      ...fakeGame,
      buildRound: (item, ctx) => ({
        ...fakeGame.buildRound(item, ctx),
        hintKey: 'games.quale-parola.hint',
        hintParams: { a: 'sole', b: 'sale' },
        hintClipIds: ['h/1', 'h/2'],
        hintShow: { emoji: '☀️', text: 'sole · sale' },
      }),
    };
    const { played } = setup([round('sole'), round('sale')], [], game);
    fireEvent.click(screen.getByRole('button', { name: 'wrong' }));
    // The sentence is for screen readers only; she sees 👂 and what to listen to (S19b).
    expect(screen.getByText('Quasi! Ascolta la differenza: sole … sale').className).toBe('p-sr');
    expect(screen.getByText('👂')).toBeTruthy();
    expect(screen.getByText('☀️')).toBeTruthy();
    // Hints are slow plays (letter sounds stay at learning speed); the prompt is not.
    expect(played[0]).toBe('p/sole');
    await waitFor(() => expect(played.slice(-2)).toEqual(['h/1 (slow)', 'h/2 (slow)']));
    // A second miss gets the same hint clips and picture (S19b: they used to change).
    fireEvent.click(screen.getByRole('button', { name: 'wrong' }));
    expect(screen.getByText('Riprova, piano.').className).toBe('p-sr');
    expect(screen.getByText('☀️')).toBeTruthy();
    await waitFor(() => expect(played.slice(-2)).toEqual(['h/1 (slow)', 'h/2 (slow)']));
    expect(played.filter((p) => p === 'h/1 (slow)')).toHaveLength(2);
  });

  it('swaps in an easy known word after 2 misses and offers a pause after 3', async () => {
    const known: Attempt[] = [1, 2].map((i) => ({
      id: `k${i}`,
      deviceId: 'd',
      childId: 'c',
      ts: i,
      gameId: 'demo' as const,
      skill: 'demo' as const,
      itemId: 'sole',
      role: 'current' as const,
      correctFirstTry: true,
      responseMs: 1,
      packVersion: 1,
    }));
    setup([round('mano'), round('pane'), round('luna'), round('nave')], known);
    const missThenRight = async (expected: string) => {
      await waitFor(() => expect(item()).toBe(expected));
      fireEvent.click(screen.getByText('wrong'));
      fireEvent.click(screen.getByText('right'));
    };
    await missThenRight('mano');
    await missThenRight('pane');
    // 2 misses: luna was replaced by the easy known word.
    await waitFor(() => expect(item()).toBe('sole'));
    expect(screen.queryByText('Facciamo una pausa?')).toBeNull();
    fireEvent.click(screen.getByText('wrong'));
    // 3 misses in a row: a pause is offered, one tap away.
    expect(screen.getByText('Facciamo una pausa?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sì, respiriamo' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('stays silent when autoPlay is off, and plays the win clips and note when right', async () => {
    const game: ChildGame<Round> = {
      ...fakeGame,
      buildRound: (item, ctx) => ({
        ...fakeGame.buildRound(item, ctx),
        autoPlay: false,
        winClipIds: ['w/1', 'w/2'],
        revealNote: 'una nota',
      }),
    };
    const { played } = setup([round('sole'), round('sale')], [], game);
    expect(played).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'right' }));
    expect(screen.getByText('una nota')).toBeTruthy();
    await waitFor(() => expect(played).toEqual(['w/1', 'w/2']));
  });

  it('looks up custom items with findItem, and never swaps in an item the game cannot play', async () => {
    const letters = new Set(['see:b', 'hear:d', 'see:p']);
    const custom: ChildGame<Round, { id: string }> = {
      ...fakeGame,
      itemsFrom: 'custom',
      eligible: () => [...letters].map((id) => ({ id, stage: null, source: 'base' as const })),
      findItem: (id) => (letters.has(id) ? { id } : undefined),
      buildRound: (item) => ({
        itemId: item.id,
        correctId: 'right',
        clipIds: { prompt: `p/${item.id}`, slow: `s/${item.id}` },
        hintKey: 'hint.listenAgain',
        revealText: item.id,
      }),
    };
    // "sole" is a known easy word, but a letter game can't play it.
    const known: Attempt[] = [1, 2].map((i) => ({
      id: `k${i}`,
      deviceId: 'd',
      childId: 'c',
      ts: i,
      gameId: 'demo' as const,
      skill: 'demo' as const,
      itemId: 'sole',
      role: 'current' as const,
      correctFirstTry: true,
      responseMs: 1,
      packVersion: 1,
    }));
    setup([round('see:b'), round('hear:d'), round('see:p')], known, custom as ChildGame<Round>);
    for (const id of ['see:b', 'hear:d']) {
      await waitFor(() => expect(item()).toBe(id));
      fireEvent.click(screen.getByText('wrong'));
      fireEvent.click(screen.getByText('right'));
    }
    await waitFor(() => expect(item()).toBe('see:p'));
  });

  it('plays clip sequences for the prompt, the hint and Piano', async () => {
    const robot: ChildGame<Round> = {
      ...fakeGame,
      buildRound: (item) => ({
        itemId: item.id,
        correctId: 'right',
        clipIds: {
          prompt: { ids: ['m', 'a'], gapMs: 5 },
          slow: { ids: ['m', 'a'], gapMs: 10 },
        },
        hintKey: 'hint.listenAgain',
        hintClipIds: [{ ids: ['m', 'a'], gapMs: 10 }, 'slow-word'],
        winClipIds: ['word'],
        revealText: item.text,
      }),
    };
    const { played } = setup([round('mano')], [], robot);
    await waitFor(() => expect(played).toEqual(['m', 'a']));
    fireEvent.click(screen.getByText('wrong'));
    await waitFor(() =>
      expect(played).toEqual(['m', 'a', 'm (slow)', 'a (slow)', 'slow-word (slow)']),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Piano' }));
    await waitFor(() => expect(played.slice(5)).toEqual(['m (slow)', 'a (slow)']));
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(played.at(-1)).toBe('word'));
  });

  it("shows a custom game's meet card for its preview item and records the meet", async () => {
    const letters = new Set(['sound:a', 'sound:m']);
    const custom: ChildGame<Round, { id: string }> = {
      ...fakeGame,
      itemsFrom: 'custom',
      eligible: () => [...letters].map((id) => ({ id, stage: null, source: 'base' as const })),
      findItem: (id) => (letters.has(id) ? { id } : undefined),
      buildRound: (item) => ({
        itemId: item.id,
        correctId: 'right',
        clipIds: { prompt: `p/${item.id}`, slow: `s/${item.id}` },
        hintKey: 'hint.listenAgain',
        revealText: item.id,
      }),
      meetCard: (item) => ({
        titleKey: 'meet.letterTitle',
        text: item.id.slice(-1),
        label: `Ascolta ${item.id}`,
        clips: { normal: `n/${item.id}`, slow: `n/${item.id}` },
        parts: [],
      }),
    };
    const { drafts, played } = setup(
      [round('sound:a'), round('sound:m', 'meet'), round('sound:m', 'preview')],
      [],
      custom as ChildGame<Round>,
    );
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(screen.getByText('Una lettera nuova!')).toBeTruthy());
    expect(played).toContain('n/sound:m');
    fireEvent.click(screen.getByRole('button', { name: /Ho capito/ }));
    await waitFor(() => expect(item()).toBe('sound:m'));
    expect(drafts.map((d) => [d.itemId, d.role])).toEqual([
      ['sound:a', 'current'],
      ['sound:m', 'meet'],
    ]);
  });

  it('opens the calm corner with one tap from inside a game', () => {
    setup([round('mano')]);
    fireEvent.click(screen.getByRole('button', { name: 'Respiriamo' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Esci' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(item()).toBe('mano');
  });

  it('shows a friendly message when there is nothing to play', () => {
    setup([]);
    expect(screen.getByText('Per questo gioco non ci sono ancora parole.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy();
  });
});

describe('SessionRunner: levels and checks (S18b)', () => {
  const right = (itemId: string, i: number): Attempt => ({
    id: `h${itemId}${i}`,
    deviceId: 'd',
    childId: 'c',
    ts: i,
    packVersion: 1,
    gameId: 'demo',
    skill: 'demo',
    itemId,
    role: 'current',
    correctFirstTry: true,
    responseMs: 1000,
  });

  it('shows a level-3 item in lower case, a new one as usual', async () => {
    const history = [0, 1, 2, 3].map((i) => right('mano', i));
    setup([round('mano', 'surewin'), round('luna', 'surewin')], history);
    const main = document.querySelector<HTMLElement>('main.session');
    expect(main?.dataset.level).toBe('3');
    expect(main?.dataset.roundCase).toBe('lower');
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    expect(main?.dataset.level).toBe('1');
    expect(main?.dataset.roundCase).toBeUndefined();
  });

  it('keeps letters she flips in capitals, even at level 3 (S23)', async () => {
    const history = [0, 1, 2, 3].flatMap((i) => [right('banana', i), right('mano', i)]);
    setup([round('banana', 'surewin'), round('mano', 'surewin')], history, fakeGame, false, {
      capitals: new Set(['b', 'd']),
    });
    const main = document.querySelector<HTMLElement>('main.session');
    expect(main?.dataset.level).toBe('3');
    expect(main?.dataset.roundCase).toBe('upper');
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('mano'));
    expect(main?.dataset.roundCase).toBe('lower');
  });

  const checkPlan = ['mano', 'luna', 'pane', 'mela', 'lama'].map((id) => round(id, 'check'));

  async function answerAll(wrong: Set<number>) {
    for (let i = 0; i < checkPlan.length; i++) {
      await waitFor(() => expect(item()).toBe(checkPlan[i]?.itemId));
      // After the prompt has played: a wrong tap during it is a sign of guessing (S22f).
      await new Promise((r) => setTimeout(r, 0));
      if (wrong.has(i)) fireEvent.click(screen.getByText('wrong'));
      fireEvent.click(screen.getByText('right'));
    }
  }

  it('a check shows its badge, and passing it says new letters are coming', async () => {
    setup(checkPlan, [], fakeGame, true);
    expect(screen.getByText(/Sfida: fai vedere/)).toBeTruthy();
    await answerAll(new Set([2]));
    expect(await screen.findByText(/Sfida superata/)).toBeTruthy();
    expect(screen.queryByText(/Sfida: fai vedere/)).toBeNull();
  });

  it('a check with 2 misses kindly says we play a bit more first', async () => {
    setup(checkPlan, [], fakeGame, true);
    await answerAll(new Set([1, 3]));
    expect(await screen.findByText(/Giochiamo ancora un po'/)).toBeTruthy();
    expect(screen.queryByText(/Sfida superata/)).toBeNull();
  });
});

describe('SessionRunner: measuring and pictures (S18c)', () => {
  /** Like `fakeGame`, but shows a picture unless the runner asks to hide it. */
  const FakeView = fakeGame.View;
  const pictureGame: ChildGame<Round> = {
    ...fakeGame,
    buildRound: (it, ctx) => ({
      ...fakeGame.buildRound(it, ctx),
      picture: !ctx.noPicture,
    }),
    View: (props: GameViewProps<Round>) => (
      <div>
        <p data-testid="picture">{props.round.picture ? 'yes' : 'no'}</p>
        <FakeView {...props} />
      </div>
    ),
  };
  const right = (itemId: string, i: number): Attempt => ({
    id: `m${itemId}${i}`,
    deviceId: 'd',
    childId: 'c',
    ts: i,
    packVersion: 1,
    gameId: 'demo',
    skill: 'demo',
    itemId,
    role: 'current',
    correctFirstTry: true,
    responseMs: 1000,
  });

  it('records one attempt per round, once won, with her number of tries', async () => {
    const { drafts } = setup([round('mano', 'surewin'), round('luna', 'surewin')], [], pictureGame);
    fireEvent.click(screen.getByText('wrong'));
    fireEvent.click(screen.getByText('wrong'));
    expect(drafts).toEqual([]);
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    fireEvent.click(screen.getByText('right'));
    await screen.findByRole('heading', { name: 'Bravissima!' });
    expect(
      drafts.map((d) => [d.itemId, d.correctFirstTry, d.wrongChoice, d.tries, d.pictureShown]),
    ).toEqual([
      ['mano', false, 'wrong', 3, true],
      ['luna', true, undefined, 1, true],
    ]);
  });

  it('still saves the attempt when she leaves the round half-way', () => {
    const { drafts } = setup([round('mano', 'surewin'), round('luna', 'surewin')]);
    fireEvent.click(screen.getByText('wrong'));
    cleanup();
    expect(drafts.map((d) => [d.itemId, d.correctFirstTry, d.tries, d.left])).toEqual([
      ['mano', false, 1, true],
    ]);
  });

  it('a check round hides the picture from level 2, other rounds keep it', async () => {
    const history = [0, 1].map((i) => right('mano', i));
    setup([round('mano', 'check'), round('luna', 'check')], history, pictureGame, true);
    expect(screen.getByTestId('picture').textContent).toBe('no');
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    expect(screen.getByTestId('picture').textContent).toBe('yes'); // level 1: new item
  });
});

describe('SessionRunner: pause (S22e)', () => {
  /** A clock the test moves by hand. */
  function clock() {
    let t = 0;
    return { now: () => t, tick: (ms: number) => (t += ms) };
  }

  it('⏸ stops the audio and the round clock; ▶️ goes on and says the prompt again', async () => {
    const c = clock();
    const stopAudio = vi.fn();
    const { drafts, played } = setup([round('mano'), round('luna')], [], fakeGame, false, {
      now: c.now,
      stopAudio,
    });
    c.tick(2000);
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    expect(stopAudio).toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /In pausa/ })).toBeTruthy();
    c.tick(5 * 60_000); // called to dinner
    const before = played.filter((p) => p === 'p/mano').length;
    fireEvent.click(screen.getByRole('button', { name: /Continua/ }));
    expect(screen.queryByRole('dialog', { name: /In pausa/ })).toBeNull();
    expect(played.filter((p) => p === 'p/mano').length).toBe(before + 1);
    c.tick(1000);
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    expect(drafts[0]?.responseMs).toBe(3000);
  });

  it('pauses by itself when the screen turns off', async () => {
    setup([round('mano')]);
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    state.mockRestore();
    expect(await screen.findByRole('dialog', { name: /In pausa/ })).toBeTruthy();
  });

  it('a win during the pause waits for ▶️ before the next round', async () => {
    setup([round('mano'), round('luna')]);
    fireEvent.click(screen.getByText('right'));
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(item()).toBe('mano');
    fireEvent.click(screen.getByRole('button', { name: /Continua/ }));
    await waitFor(() => expect(item()).toBe('luna'));
  });

  it('time in the calm corner is not counted either', async () => {
    const c = clock();
    const { drafts } = setup([round('mano'), round('luna')], [], fakeGame, false, { now: c.now });
    c.tick(1000);
    fireEvent.click(screen.getByRole('button', { name: 'Respiriamo' }));
    c.tick(60_000);
    fireEvent.click(await screen.findByRole('button', { name: 'Esci' }));
    c.tick(500);
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(item()).toBe('luna'));
    expect(drafts[0]?.responseMs).toBe(1500);
  });
});

describe('SessionRunner: guessing (S22f)', () => {
  const ids = ['mano', 'luna', 'pane', 'mela', 'lama', 'nave', 'pala', 'mare'];
  const plan = ids.map((id) => round(id));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const howTo = () => document.querySelector('.howto');

  /** Plays round `id`: a wrong tap after the prompt has ended, then the right one. */
  async function retry(id: string) {
    await waitFor(() => {
      expect(howTo()).toBeNull();
      expect(item()).toBe(id);
    });
    await tick();
    fireEvent.click(screen.getByText('wrong'));
    fireEvent.click(screen.getByText('right'));
  }

  async function startGame() {
    const go = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[data-howto-go]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    fireEvent.click(go);
  }

  it('3 of 4 rounds with 2 tries replay the demo; if it goes on, the game rests', async () => {
    const onRest = vi.fn();
    const onNextGame = vi.fn();
    const { drafts } = setup(plan, [], fakeGame, false, {
      onRest,
      onNextGame,
      demoStepMs: 1,
      nextGame: { id: 'quale-parola', icon: '👂', titleKey: 'games.quale-parola.title' },
    });
    for (const id of ids.slice(0, 3)) await retry(id);
    // The demo shows before round 4, then the session goes on.
    await waitFor(() => expect(howTo()).not.toBeNull());
    await startGame();
    for (const id of ids.slice(3, 6)) await retry(id);
    // Still guessing: the game ends on that win (no easy known word yet) and rests.
    expect(await screen.findByText(/Ora giochiamo a Quale parola/)).toBeTruthy();
    expect(onRest).toHaveBeenCalledOnce();
    expect(drafts).toHaveLength(6);
    expect(screen.queryByText('Ancora!')).toBeNull();
    fireEvent.click(screen.getByText(/Ora giochiamo a/));
    expect(onNextGame).toHaveBeenCalledWith('quale-parola');
  });

  it('2 wrong taps while the prompt is still playing replay the demo', async () => {
    setup(plan, [], fakeGame, false, {
      demoStepMs: 1,
      // A prompt lasts 50 ms: a tap as soon as the round shows is early.
      playClip: (id) =>
        new Promise((r) => setTimeout(() => r('played'), id.startsWith('p/') ? 50 : 0)),
    });
    for (const id of ids.slice(0, 2)) {
      await waitFor(() => expect(item()).toBe(id));
      fireEvent.click(screen.getByText('wrong'));
      fireEvent.click(screen.getByText('right'));
    }
    await waitFor(() => expect(howTo()).not.toBeNull());
  });

  it('❓ shows how to play mid-round; the round goes on with its tries', async () => {
    const { drafts } = setup(plan, [], fakeGame, false, { demoStepMs: 1 });
    await waitFor(() => expect(item()).toBe('mano'));
    await tick();
    fireEvent.click(screen.getByText('wrong'));
    fireEvent.click(screen.getByRole('button', { name: 'Come si gioca' }));
    await startGame();
    await waitFor(() => expect(item()).toBe('mano'));
    fireEvent.click(screen.getByText('right'));
    await waitFor(() => expect(drafts).toHaveLength(1));
    expect(drafts[0]).toMatchObject({ itemId: 'mano', correctFirstTry: false, tries: 2 });
  });
});
