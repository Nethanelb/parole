/**
 * The local parent area (English): progress, her class's units, practice mix, notebook words,
 * this device and the calm tips. Everything is read from and saved to this phone only.
 */
import { type LessonPack, unitDefs } from '@parole/content';
import {
  type Attempt,
  type ConfusionFlag,
  memorisedGames,
  nextUnits,
  type Progress,
  rightInGamesMissedInTest,
  sessionsPerGame,
  VERIFICA_EVERY_DAYS,
  VERIFICA_MEMO_DAYS,
  verificaResults,
} from '@parole/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { applyLetterCase } from '../app/letterCase';
import { navigate } from '../app/router';
import { APP_VERSION } from '../app/version';
import { audioReadiness, player, type Readiness } from '../audio';
import {
  attemptsRepo,
  classPosition,
  clearHistory,
  eventsRepo,
  getActivePack,
  getClassSchool,
  getConfusions,
  getHardWords,
  getLearningPlan,
  getPositions,
  type HerPlan,
  type LastClear,
  type LetterCase,
  type LogEvent,
  localWordsRepo,
  type MissingClip,
  missingClipsRepo,
  type NotebookWord,
  type Positions,
  progressRepo,
  type ReportRow,
  reportsRepo,
  type SchoolRecord,
  settingsRepo,
  unitsSetBack,
} from '../data';
import { findGame, GAMES, gameReady } from '../games/registry';
import { t, tp } from '../i18n';
import { answerFor } from '../report/build';
import { copyReport, saveProblem, saveWeek, sendWaiting } from '../report/collect';
import { SERVER_URL } from '../report/upload';
import { levelInfo } from '../screens/levelProgress';
import { type Availability, loadAvailability } from '../session/availability';
import { verificaItems } from '../verifica/verifica';
import { DeviceCard } from './DeviceCard';
import { DoseCard } from './DoseCard';
import { doseOf } from './dose';
import { FrontierCard } from './FrontierCard';
import { fluencyRows } from './fluency';
import { LearningCard } from './LearningCard';
import { LettersCard } from './LettersCard';
import { focusNext, letterRows, weeklyHistory } from './learning';
import { MemoCard } from './MemoCard';
import { MixCard } from './MixCard';
import { type MixPercent, toMix, toPercent } from './mix';
import { NextLevelCard, openingRow, restRows } from './NextLevelCard';
import { NotebookCard } from './NotebookCard';
import { ProgressCard } from './ProgressCard';
import { paceLine } from './pace';
import { ReportCard, type RoundChoice } from './ReportCard';
import { confusedPairs, levelRows, newWordsThisWeek, skillRows, trickiestWords } from './stats';
import { type ClearScope, TestingCard } from './TestingCard';
import { TipsCard } from './TipsCard';
import { UnitsCard } from './UnitsCard';
import { VerificaCard } from './VerificaCard';

interface ParentData {
  pack: LessonPack;
  /** The pairs she mixes up now (S23). */
  mixups: ConfusionFlag[];
  /** Her learning plan: both frontiers, the gap, her pace (S22). */
  herPlan: HerPlan;
  /** The class's units with assumed ones (drift): what her steps follow. */
  classSchool: SchoolRecord;
  progress: Progress;
  /** What her class has done (the ticked units). */
  school: SchoolRecord;
  mix: MixPercent;
  words: NotebookWord[];
  attempts: number;
  /** The whole attempts log: the statistics and history are computed from it. */
  log: Attempt[];
  hard: ReadonlySet<string>;
  persisted: boolean | null | undefined;
  missing: MissingClip[];
  /** Clips (and pictograms) ready offline on this device, or null if it can't tell. */
  audio: Readiness | null;
  testMode: boolean;
  letterCase: LetterCase;
  /** The step she unlocked by passing checks before S22d (see core's `playPosition`). */
  unlocked: string | undefined;
  /** Her class's step and each game's (S22d). */
  positions: Positions;
  /** Games whose Sfida she tried at a step and must play once before it comes back. */
  checkWait: Partial<Record<string, string>>;
  /** Games resting after guessing, and games waiting to open (S22f). */
  availability: Availability;
  /** The clear of practice history that can be undone, if any. */
  lastClear: LastClear | undefined;
  /** Reports saved on this phone, newest first (S19c). */
  reports: ReportRow[];
  /** Her latest rounds as logged (test mode included), oldest first. */
  rounds: LogEvent[];
}

/** When each "clear practice history" choice starts: the last hour, today (local), everything. */
export function clearSince(scope: ClearScope, now: number): number {
  if (scope === 'hour') return now - 60 * 60 * 1000;
  if (scope === 'today') return new Date(now).setHours(0, 0, 0, 0);
  return 0;
}

/** Rounds a report can point at: her latest answers, newest first. */
const REPORT_ROUNDS = 20;

function roundChoices(rounds: readonly LogEvent[], log: readonly Attempt[]): RoundChoice[] {
  return rounds
    .slice(-REPORT_ROUNDS)
    .reverse()
    .map((r) => {
      const gameId = String(r.data?.game ?? '');
      const game = findGame(gameId);
      const answer = answerFor(r, log);
      return {
        id: String(r.id),
        label: tp('report.roundRow', {
          time: new Date(r.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          game: game ? t(game.titleKey) : gameId,
          item: String(r.data?.item ?? ''),
          result: answer ? (answer.correctFirstTry ? '✓' : '✗') : '',
        }),
      };
    });
}

/** Online or not, kept up to date. */
function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** The clip the parents' sound test plays. */
const TEST_CLIP = 'it/ui/bravissima';

async function loadParentData(now: number): Promise<ParentData> {
  const [
    pack,
    progress,
    school,
    mix,
    words,
    log,
    attempts,
    persisted,
    missing,
    testMode,
    letterCase,
    unlocked,
    hard,
    checkWait,
    audio,
    lastClear,
    reports,
    recent,
  ] = await Promise.all([
    getActivePack(),
    progressRepo.get(),
    getClassSchool(),
    settingsRepo.get('mix'),
    localWordsRepo.all(),
    attemptsRepo.all(),
    attemptsRepo.count(),
    settingsRepo.get('storagePersisted'),
    missingClipsRepo.all(),
    settingsRepo.get('testMode'),
    settingsRepo.get('letterCase'),
    settingsRepo.get('unlocked'),
    getHardWords(),
    settingsRepo.get('checkWait'),
    audioReadiness().catch(() => null),
    clearHistory.last(),
    reportsRepo.all(),
    eventsRepo.latest(600),
  ]);
  const herPlan = await getLearningPlan(pack, progress, { now, remember: !testMode });
  const positions = await getPositions(pack, now);
  const ready = (id: string) => {
    const g = GAMES.find((x) => x.id === id);
    return !!g && gameReady(g, positions.mine, pack);
  };
  const availability = await loadAvailability(GAMES, herPlan.sessions, { now, testMode, ready });
  const { flags: mixups } = await getConfusions(pack, progress, [], { now });
  return {
    availability,
    positions,
    pack,
    mixups,
    progress,
    herPlan,
    classSchool: school.school,
    school: school.record,
    mix: toPercent(mix),
    words,
    attempts,
    log,
    hard,
    persisted,
    missing,
    audio,
    testMode,
    letterCase,
    unlocked,
    checkWait,
    lastClear,
    reports,
    rounds: recent.filter((e) => e.kind === 'round'),
  };
}

/** A Verifica item's label: the letter, or the word. */
const DAY_MS = 86_400_000;

/** S26d: the "Learning or memorising?" card from the parent data. */
function MemoSection({ data, now }: { data: ParentData; now: number }) {
  const { pack, herPlan, availability } = data;
  const [rules, setRules] = useState<boolean | undefined>();
  useEffect(() => {
    settingsRepo.get('homeRules').then(setRules).catch(warn('load the home rules'));
  }, []);
  const open = GAMES.filter(
    (g) =>
      g.id !== 'demo' && !availability.locked.has(g.id) && gameReady(g, data.positions.play, pack),
  );
  const ids = open.map((g) => g.id);
  const memorised = memorisedGames(herPlan.sessions, ids, now);
  const results = verificaResults(data.log);
  const last = results.at(-1);
  const counts = sessionsPerGame(herPlan.sessions, ids, now);
  const wait = (memorised.length > 0 ? VERIFICA_MEMO_DAYS : VERIFICA_EVERY_DAYS) * DAY_MS;
  const titleOf = (id: string) => {
    const g = findGame(id);
    return g ? t(g.titleKey) : id;
  };
  return (
    <MemoCard
      memorised={memorised}
      gapWords={rightInGamesMissedInTest(data.log, last).map((id) => verificaLabel(pack, id))}
      games={open.map((g) => ({ id: g.id, titleKey: g.titleKey, sessions: counts.get(g.id) ?? 0 }))}
      verificaInDays={last ? Math.max(0, Math.ceil((last.ts + wait - now) / DAY_MS)) : undefined}
      titleOf={titleOf}
      rules={rules}
      onRules={(on) => {
        setRules(on);
        settingsRepo.set('homeRules', on).catch(warn('save the home rules'));
      }}
    />
  );
}

function verificaLabel(pack: LessonPack, id: string): string {
  const item = verificaItems(pack).get(id);
  if (!item) return id;
  return item.kind === 'letter' ? item.letter.letter.toUpperCase() : item.word.text;
}

const warn = (what: string) => (error: unknown) =>
  console.warn(`[parole] could not ${what}`, error);

export function ParentView({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<ParentData | undefined>();
  const [stageSaved, setStageSaved] = useState(false);
  const [stepSaved, setStepSaved] = useState(false);
  /** Counts class-unit changes, so a slow restage never overwrites a newer one. */
  const schoolSeq = useRef(0);
  const [caseSaved, setCaseSaved] = useState(false);
  const [now] = useState(() => Date.now());
  const online = useOnline();

  const reload = () => loadParentData(now).then(setData).catch(warn('load the parent view'));
  // Load once on open.
  useEffect(() => void reload(), []);

  const header = (
    <header class="top">
      <button type="button" class="link" onClick={onBack}>
        ← {tp('parent.back')}
      </button>
      <h1>{tp('parent.title')}</h1>
    </header>
  );

  if (!data) {
    return (
      <main class="screen parent" lang="en">
        {header}
        <p>{tp('parent.loading')}</p>
      </main>
    );
  }

  const { pack, progress } = data;
  const classPos = classPosition(pack, data.classSchool);
  const verifiche = verificaResults(data.log);
  const { herPlan } = data;
  const stepLabel = (id: string) => pack.curriculum.find((s) => s.id === id)?.label ?? id;
  const unitLabel = (id: string) => pack.units.find((u) => u.id === id)?.label ?? id;
  return (
    <main class="screen parent" lang="en">
      {header}
      <p class="aid">{tp('parent.aid')}</p>
      <ReportCard
        rounds={roundChoices(data.rounds, data.log)}
        reports={data.reports}
        online={online}
        serverReady={SERVER_URL !== null}
        onSave={async (note, roundId) => {
          const round = data.rounds.find((r) => String(r.id) === roundId);
          await saveProblem(note, round, data.log, APP_VERSION);
          await reload();
          void sendWaiting().then(reload, () => {});
        }}
        onWeek={async () => {
          await saveWeek(data.log, APP_VERSION, tp('report.weekSummary'));
          await reload();
          void sendWaiting().then(reload, () => {});
        }}
        onSendNow={async () => {
          const result = await sendWaiting();
          await reload();
          return result;
        }}
        onCopy={async (row) => {
          const ok = await copyReport(row);
          await reload();
          return ok;
        }}
        onRemove={async (id) => {
          await reportsRepo.remove(id);
          await reload();
        }}
      />
      <UnitsCard
        units={pack.units}
        school={data.school}
        saved={stageSaved}
        classLabel={stepLabel(classPos.stageId)}
        nextLabels={nextUnits(unitDefs(pack), data.school.taught, 3).map(unitLabel)}
        pace={paceLine(pack.curriculum, classPos, data.positions.mine, verifiche, now)}
        onChange={(units) => {
          const school: SchoolRecord = { ...units, setBy: 'parent', ts: Date.now() };
          const seq = ++schoolSeq.current;
          setData((d) => d && { ...d, school });
          settingsRepo
            .set('schoolUnits', school)
            // Her class's steps changed: restage the pack on them. Taps can come faster than
            // this: only the newest one's pack is kept.
            .then(() => Promise.all([getActivePack(), getClassSchool()]))
            .then(async ([fresh, cls]) => {
              const plan = await getLearningPlan(fresh, progress, { remember: !data.testMode });
              const positions = await getPositions(fresh);
              if (seq === schoolSeq.current)
                setData(
                  (d) =>
                    d && {
                      ...d,
                      pack: fresh,
                      classSchool: cls.school,
                      herPlan: plan,
                      positions,
                    },
                );
              setStageSaved(true);
            })
            .catch(warn('save her class units'));
        }}
      />
      <VerificaCard
        results={verifiche}
        herLabel={stepLabel(data.positions.mine.stageId)}
        classLabel={stepLabel(classPos.stageId)}
        pace={paceLine(pack.curriculum, classPos, data.positions.mine, verifiche, now)}
        itemLabel={(id) => verificaLabel(pack, id)}
        saved={stepSaved}
        onStart={() => navigate({ name: 'verifica' })}
        onSetBack={
          data.positions.mine.stageId ===
          pack.curriculum.slice().sort((a, b) => a.order - b.order)[0]?.id
            ? undefined
            : () => {
                const units = unitsSetBack(pack, data.positions.myStep.units);
                settingsRepo
                  .set('myStep', { units, since: Date.now(), setBy: 'parent' })
                  .then(() => getPositions(pack))
                  .then((positions) => {
                    setData((d) => d && { ...d, positions });
                    setStepSaved(true);
                  })
                  .catch(warn('set her step back'));
              }
        }
      />
      <FrontierCard
        plan={herPlan.plan}
        taught={herPlan.frontiers.taught}
        assumed={herPlan.frontiers.assumed}
        hers={herPlan.frontiers.hers}
        gap={herPlan.frontiers.gap}
        unmeasured={herPlan.frontiers.unmeasured}
        unitLabel={unitLabel}
        stale={herPlan.stale ? (data.school.setBy === 'auto' ? 'never' : 'old') : false}
        wideGapNote={herPlan.wideGapNote}
      />
      <NextLevelCard
        info={levelInfo(pack, progress, data.positions, data.checkWait, herPlan.sessions)}
        stepLabel={stepLabel}
        rests={restRows(GAMES, data.availability, herPlan.sessions)}
        opening={openingRow(GAMES, data.availability, herPlan.sessions, (g) =>
          gameReady(g, data.positions.mine, pack),
        )}
      />
      <MemoSection data={data} now={now} />
      <DoseCard
        dose={doseOf(
          data.log.map((a) => a.ts),
          now,
        )}
      />
      <ProgressCard
        skills={skillRows(progress)}
        tricky={trickiestWords(progress, pack.words)}
        pairs={confusedPairs(progress)}
        newThisWeek={newWordsThisWeek(progress, now)}
        levels={levelRows(progress, pack.words, GAMES, pack)}
      />
      <LearningCard
        letters={letterRows(data.log, progress, now)}
        weeks={weeklyHistory(data.log)}
        fluency={fluencyRows(data.log, progress, now)}
        focus={focusNext(progress, pack.words, now, data.hard)}
        topPair={confusedPairs(progress)[0]?.pair}
        mixups={data.mixups}
      />
      <LettersCard
        letterCase={data.letterCase}
        saved={caseSaved}
        onChange={(letterCase) => {
          setData({ ...data, letterCase });
          setCaseSaved(false);
          applyLetterCase(letterCase);
          settingsRepo
            .set('letterCase', letterCase)
            .then(() => setCaseSaved(true))
            .catch(warn('save the letter case'));
        }}
      />
      <MixCard
        mix={data.mix}
        onChange={(mix) => {
          setData({ ...data, mix });
          settingsRepo.set('mix', toMix(mix)).catch(warn('save the mix'));
        }}
      />
      <NotebookCard
        words={data.words}
        curriculum={pack.curriculum}
        onAdd={async (word) => {
          await localWordsRepo.put(word);
          await reload();
        }}
        onRemove={async (id) => {
          await localWordsRepo.remove(id);
          await reload();
        }}
      />
      <TestingCard
        testMode={data.testMode}
        counts={{
          hour: data.log.filter((a) => a.ts >= clearSince('hour', now)).length,
          today: data.log.filter((a) => a.ts >= clearSince('today', now)).length,
          all: data.attempts,
        }}
        lastClear={data.lastClear}
        onTestMode={(testMode) => {
          setData({ ...data, testMode });
          settingsRepo.set('testMode', testMode).catch(warn('save test mode'));
        }}
        onClear={async (scope) => {
          const n = await clearHistory.clearSince(clearSince(scope, now));
          await reload();
          return n;
        }}
        onUndo={async () => {
          const n = await clearHistory.undo();
          await reload();
          return n;
        }}
      />
      <DeviceCard
        persisted={data.persisted}
        attempts={data.attempts}
        missing={data.missing}
        audio={data.audio}
        version={APP_VERSION}
        onTestSound={async () =>
          (await player.play(TEST_CLIP)) === 'played' ? undefined : (player.failure() ?? 'unknown')
        }
      />
      <TipsCard />
      <p class="aid credits">
        {tp('parent.credits')}{' '}
        <a href="https://arasaac.org" target="_blank" rel="noreferrer">
          arasaac.org
        </a>
      </p>
    </main>
  );
}
