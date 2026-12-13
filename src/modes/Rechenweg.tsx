import { useState } from 'react';
import { Feedback, Field, Keypad, LevelDots, Merke, OpChoice, useFields } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { Sprechen } from '../components/Sprechen';
import { checkRechenweg, checkZehnerEiner, type RechenwegResult, type ZehnerEinerAnswer } from '../core/check';
import { generateExtra, generateTask } from '../core/generator';
import { pickFocus } from '../core/progress';
import { fmtTask, fmtTotal, opSymbol, solve, STRATEGY_NAME } from '../core/strategy';
import type { Finding, MistakeId, Op, Solution } from '../core/types';
import { difficultyFor, useSession, useTaskFlow, useTasks } from '../session';

type Format = 'weg' | 'ze';

export function Rechenweg() {
  const [format, setFormat] = useState<Format>('weg');
  return (
    <div className="mode">
      <span className="seg">
        <button type="button" className={format === 'weg' ? 'on' : ''} onClick={() => setFormat('weg')}>
          Rechenweg aufschreiben
        </button>
        <button type="button" className={format === 'ze' ? 'on' : ''} onClick={() => setFormat('ze')}>
          Zehner und Einer extra
        </button>
      </span>
      {format === 'weg' ? <WegMode /> : <ZeMode />}
    </div>
  );
}

function WegMode() {
  const { progress, rng, opPref } = useSession();
  const make = () => {
    const focus = pickFocus(rng, progress.attempts, ['korrektur_vergessen', 'korrektur_falsch', 'sonstiges']);
    return generateTask(rng, {
      op: opPref,
      strategy: focus === 'sonstiges' ? 'S' : 'H',
      difficulty: difficultyFor(progress.level.rechenweg ?? 0),
    });
  };
  const tasks = useTasks('rechenweg', make);
  return (
    <>
      <header className="mode-head">
        <h2>Schreibe den Rechenweg auf.</h2>
        <LevelDots level={tasks.level} />
      </header>
      {tasks.retry && (
        <p className="auftrag">
          <span className="badge">Gleich noch einmal – mit Hilfe</span>
        </p>
      )}
      <WegTask key={tasks.n} sol={tasks.sol} level={tasks.level} onNext={tasks.next} />
      <Merke />
    </>
  );
}

function WegTask({ sol, level, onNext }: { sol: Solution; level: number; onNext(hadMistake: boolean): void }) {
  const { record } = useSession();
  const { task } = sol;
  const prefill = level < 2;
  const f = useFields(['l1a', 'l1b', 'l1r', 'l2a', 'l2b', 'l2r'], prefill ? { l1a: String(task.a) } : {}, prefill ? ['l1a'] : []);
  const [ops, setOps] = useState<[Op | undefined, Op | undefined]>([prefill ? task.op : undefined, undefined]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [checks, setChecks] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [res, setRes] = useState<RechenwegResult>();
  const [phase, setPhase] = useState<'work' | 'speak' | 'done'>('work');

  const check = () => {
    const r = checkRechenweg(task, [
      { a: f.num('l1a'), op: ops[0], b: f.num('l1b'), r: f.num('l1r') },
      { a: f.num('l2a'), op: ops[1], b: f.num('l2b'), r: f.num('l2r') },
    ]);
    if (checks === 0) {
      const tags: MistakeId[] = sol.variant === 'H' || task.b % 10 >= 7 ? ['korrektur_vergessen', 'korrektur_falsch'] : [];
      record({ mode: 'rechenweg', ok: r.correct, mistakes: [...new Set(r.findings.map((x) => x.mistake))], tags });
    }
    setChecks(checks + 1);
    setFindings(r.findings);
    if (!r.correct) return setHadMistake(true);
    setRes(r);
    f.setActive(null);
    setPhase(spokenFor(r) ? 'speak' : 'done');
  };

  // Say-aloud sentence if her two lines are one of the book's ways.
  const spokenFor = (r: RechenwegResult) =>
    (['H', 'ZE', 'NZ'] as const).map((v) => solve(task, v)).find((x) => x && x.jumps.every((j, i) => j.delta === r.jumps![i].delta));

  const bad = (id: string) => findings.some((x) => x.field === id || (x.field && x.field.length === 2 && id.startsWith(x.field)));
  const solved = phase !== 'work';
  const flash = findings[0]?.flashJump;
  const line = (n: 1 | 2) => (
    <p className="equation">
      <Field f={f} id={`l${n}a`} bad={bad(`l${n}a`)} locked={solved || (n === 1 && prefill)} />
      <OpChoice
        value={ops[n - 1]}
        onChange={(op) => setOps(n === 1 ? [op, ops[1]] : [ops[0], op])}
        bad={bad(`l${n}op`)}
        locked={solved || (n === 1 && prefill)}
      />
      <Field f={f} id={`l${n}b`} bad={bad(`l${n}b`)} locked={solved} />
      <span className="eq">=</span>
      <Field f={f} id={`l${n}r`} bad={bad(`l${n}r`)} locked={solved} />
    </p>
  );

  return (
    <>
      <div className="card">
        <p className="aufgabe">
          {fmtTask(task)} = <span className={solved ? 'ergebnis' : 'ergebnis leer'}>{solved ? sol.result : '?'}</span>
        </p>
        {solved && res?.jumps ? (
          <Rechenstrich start={task.a} jumps={res.jumps.map((j) => ({ delta: j.delta }))} total={fmtTotal(res.jumps.map((j) => j.delta))} colorDirs />
        ) : (
          level === 0 && (
            <Rechenstrich
              start={task.a}
              jumps={sol.jumps.map((j, i) => ({ delta: j.delta, landing: '?', flash: flash === i }))}
              colorDirs
            />
          )
        )}
        {line(1)}
        {line(2)}
      </div>

      {phase === 'work' && <Feedback findings={findings} />}
      {solved && res && <Feedback ok={<p>Richtig! Du hast gerechnet: {STRATEGY_NAME[res.strategy!]}.</p>} />}
      {phase === 'speak' && res && <Sprechen sol={spokenFor(res)!} onDone={() => setPhase('done')} />}
      <div className="row">
        {phase === 'work' && (
          <button type="button" className="btn primary" onClick={check}>
            Prüfen
          </button>
        )}
        {phase === 'done' && (
          <button type="button" className="btn primary" onClick={() => onNext(hadMistake)}>
            Weiter ➜
          </button>
        )}
      </div>
      {phase === 'work' && <Keypad f={f} onEnter={check} />}
    </>
  );
}

function ZeMode() {
  const { progress, rng, opPref } = useSession();
  const tasks = useTaskFlow(
    'rechenweg',
    () => generateExtra(rng, opPref, difficultyFor(progress.level.rechenweg ?? 0)),
    (prev) => generateExtra(rng, prev.task.op, 2),
  );
  return (
    <>
      <header className="mode-head">
        <h2>Rechne Zehner und Einer extra.</h2>
        <LevelDots level={tasks.level} />
      </header>
      <ZeTask key={tasks.n} sol={tasks.sol} level={tasks.level} onNext={tasks.next} />
    </>
  );
}

const ZE_IDS = ['za', 'zb', 'zr', 'ea', 'eb', 'er', 'sa', 'sb', 'sr'] as const;

function ZeTask({ sol, level, onNext }: { sol: Solution; level: number; onNext(hadMistake: boolean): void }) {
  const { record } = useSession();
  const { a, b } = sol.task;
  const given: Record<string, string> =
    level === 0 ? { za: String(a - (a % 10)), zb: String(b - (b % 10)), ea: String(a % 10), eb: String(b % 10) } : {};
  const f = useFields([...ZE_IDS], given, Object.keys(given));
  const [findings, setFindings] = useState<Finding[]>([]);
  const [checks, setChecks] = useState(0);
  const [solved, setSolved] = useState(false);

  const check = () => {
    if (solved) return onNext(checks > 1);
    const ans = Object.fromEntries(ZE_IDS.map((id) => [id, f.num(id)])) as ZehnerEinerAnswer;
    const r = checkZehnerEiner(sol.task, ans);
    if (checks === 0) record({ mode: 'rechenweg', ok: r.correct, mistakes: r.correct ? [] : ['sonstiges'], tags: [] });
    setChecks(checks + 1);
    setFindings(r.findings);
    if (r.correct) {
      setSolved(true);
      f.setActive(null);
    }
  };

  const row = (label: string, ids: readonly [string, string, string], op: Op = '+') => (
    <p className="equation">
      <span className="rowlabel">{label}</span>
      <Field f={f} id={ids[0]} bad={findings.some((x) => x.field === ids[0])} locked={solved || ids[0] in given} />
      <span className="eq">{opSymbol(op)}</span>
      <Field f={f} id={ids[1]} bad={findings.some((x) => x.field === ids[1])} locked={solved || ids[1] in given} />
      <span className="eq">=</span>
      <Field f={f} id={ids[2]} bad={findings.some((x) => x.field === ids[2])} locked={solved} />
    </p>
  );

  return (
    <>
      <div className="card">
        <p className="aufgabe">
          {fmtTask(sol.task)} = <span className={solved ? 'ergebnis' : 'ergebnis leer'}>{solved ? sol.result : '?'}</span>
        </p>
        {row('Zehner', ['za', 'zb', 'zr'], sol.task.op)}
        {row('Einer', ['ea', 'eb', 'er'], sol.task.op)}
        {row('Zusammen', ['sa', 'sb', 'sr'])}
      </div>
      {solved ? <Feedback ok={<p>Richtig! {fmtTask(sol.task)} = {sol.result}.</p>} /> : <Feedback findings={findings} />}
      <div className="row">
        <button type="button" className="btn primary" onClick={check}>
          {solved ? 'Weiter ➜' : 'Prüfen'}
        </button>
      </div>
      {!solved && <Keypad f={f} onEnter={check} />}
    </>
  );
}
