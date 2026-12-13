import { useState } from 'react';
import { Feedback, Field, Keypad, LevelDots, Merke, OpChoice, TickHS, useFields } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { checkLesen } from '../core/check';
import { generateTask } from '../core/generator';
import { pickFocus } from '../core/progress';
import { fmtTask, fmtTotal, STRATEGY_NAME } from '../core/strategy';
import type { Finding, MistakeId, Op, Solution, Strategy, Variant } from '../core/types';
import { difficultyFor, useSession, useTasks } from '../session';

const FOCI: MistakeId[] = ['korrektur_vergessen', 'richtung_gelesen', 'hs_verwechselt', 'sprung_ignoriert'];

export function Lesen() {
  const { progress, rng, opPref } = useSession();
  const make = () => {
    const focus = pickFocus(rng, progress.attempts, FOCI);
    // H lines train mistakes 1 and 3; S lines with the small jump first train 5 and 6.
    const variant: Variant =
      focus === 'korrektur_vergessen' || focus === 'richtung_gelesen'
        ? 'H'
        : focus === 'sprung_ignoriert'
          ? rng.pick(['NZ', 'NZ', 'ZE'])
          : rng.pick(['H', 'NZ']);
    return generateTask(rng, { op: opPref, strategy: 'mix', variant, difficulty: difficultyFor(progress.level.lesen ?? 0) });
  };
  const tasks = useTasks('lesen', make);
  return (
    <div className="mode">
      <header className="mode-head">
        <h2>Welche Aufgabe wurde gerechnet?</h2>
        <LevelDots level={tasks.level} />
      </header>
      <p className="auftrag">
        Schreibe auf und kreuze an: Mit Hilfsaufgabe (H) oder Schrittweise (S).
        {tasks.retry && <span className="badge">Gleich noch einmal – mit Hilfe</span>}
      </p>
      <LesenTask key={tasks.n} sol={tasks.sol} level={tasks.level} onNext={tasks.next} />
      <Merke />
    </div>
  );
}

function LesenTask({ sol, level, onNext }: { sol: Solution; level: number; onNext(hadMistake: boolean): void }) {
  const { record } = useSession();
  const f = useFields(['a', 'b', 'result']);
  const [op, setOp] = useState<Op>();
  const [strategy, setStrategy] = useState<Strategy>();
  const [findings, setFindings] = useState<Finding[]>([]);
  const [checks, setChecks] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<number | null>(null);
  const [incomplete, setIncomplete] = useState(false);

  const check = () => {
    if (solved) return onNext(hadMistake);
    const ans = { a: f.num('a'), op, b: f.num('b'), result: f.num('result'), strategy };
    if (Object.values(ans).some((v) => v === undefined)) return setIncomplete(true);
    setIncomplete(false);
    const res = checkLesen(sol, ans);
    if (checks === 0) {
      const tags: MistakeId[] =
        sol.variant === 'H' ? ['korrektur_vergessen', 'richtung_gelesen', 'hs_verwechselt'] : ['sprung_ignoriert', 'hs_verwechselt'];
      record({ mode: 'lesen', ok: res.correct, mistakes: [...new Set(res.findings.map((x) => x.mistake))], tags });
    }
    setChecks(checks + 1);
    setFindings(res.findings);
    if (res.correct) {
      setSolved(true);
      setHint(null);
    } else setHadMistake(true);
  };

  const showSolution = () => {
    f.set({ a: String(sol.task.a), b: String(sol.task.b), result: String(sol.result) }, null);
    setOp(sol.task.op);
    setStrategy(sol.strategy);
    setFindings([]);
    setSolved(true);
  };

  const bad = (field: string) => findings.some((x) => x.field === field);
  const flash = hint !== null && hint < sol.jumps.length ? hint : findings[0]?.flashJump;
  const totalText = fmtTotal(sol.jumps.map((j) => j.delta));
  const showTotal = solved || (hint !== null && hint >= sol.jumps.length);

  return (
    <>
      <div className="card">
        <Rechenstrich
          start={sol.task.a}
          jumps={sol.jumps.map((j, i) => ({ delta: j.delta, flash: flash === i }))}
          colorDirs={level === 0}
          total={showTotal ? totalText : null}
        />
        <div className="equation">
          <Field f={f} id="a" bad={bad('a')} locked={solved} />
          <OpChoice value={op} onChange={setOp} bad={bad('op')} locked={solved} />
          <Field f={f} id="b" bad={bad('b')} locked={solved} />
          <span className="eq">=</span>
          <Field f={f} id="result" bad={bad('result')} locked={solved} />
          <TickHS value={strategy} onChange={(s) => !solved && setStrategy(s)} bad={bad('strategy')} />
        </div>
      </div>

      {hint !== null && !solved && <Hint sol={sol} step={hint} setStep={setHint} />}
      {incomplete && <p className="feedback hint">Fülle alle Kästchen aus, wähle + oder − und kreuze H oder S an.</p>}
      {solved ? (
        <Feedback ok={<p>Richtig! {fmtTask(sol.task)} = {sol.result}. {STRATEGY_NAME[sol.strategy]}.</p>} />
      ) : (
        <Feedback findings={findings.slice(0, 2)} />
      )}

      <div className="row">
        {!solved && (level < 2 || checks > 0) && hint === null && (
          <button type="button" className="btn soft" onClick={() => setHint(0)}>
            💡 Tipp
          </button>
        )}
        {!solved && checks >= 3 && (
          <button type="button" className="btn soft" onClick={showSolution}>
            Lösung zeigen
          </button>
        )}
        <button type="button" className="btn primary" onClick={check}>
          {solved ? 'Weiter ➜' : 'Prüfen'}
        </button>
      </div>
      {!solved && <Keypad f={f} onEnter={check} />}
    </>
  );
}

/** Walks through the jumps one by one: forward or backward? How big? */
function Hint({ sol, step, setStep }: { sol: Solution; step: number; setStep(n: number): void }) {
  const [dirOk, setDirOk] = useState(false);
  const [msg, setMsg] = useState('');
  const jumps = sol.jumps;
  if (step >= jumps.length) {
    const say = (d: number) => `${Math.abs(d)} ${d < 0 ? 'zurück' : 'vor'}`;
    return (
      <div className="hintbox">
        <p>
          Erst {jumps.map((j) => say(j.delta)).join(', dann ')}. Zusammen sind das <b>{say(sol.result - sol.task.a)}</b>.
        </p>
        <p>Der grüne Pfeil zeigt den ganzen Weg vom Start bis zum Ende.</p>
      </div>
    );
  }
  const j = jumps[step];
  const sizes = [...new Set([...jumps.map((x) => Math.abs(x.delta)), jumps.reduce((s, x) => s + Math.abs(x.delta), 0)])].sort(
    (a, b) => a - b,
  );
  const pickDir = (dir: number) => {
    if (dir === Math.sign(j.delta)) {
      setDirOk(true);
      setMsg('');
    } else setMsg(`Schau auf die Pfeilspitze: Sie zeigt nach ${j.delta < 0 ? 'links. Das ist rückwärts' : 'rechts. Das ist vorwärts'}.`);
  };
  const pickSize = (n: number) => {
    if (n === Math.abs(j.delta)) {
      setDirOk(false);
      setMsg('');
      setStep(step + 1);
    } else setMsg('Schau auf die Zahl über dem blinkenden Bogen.');
  };
  return (
    <div className="hintbox">
      <p>
        <b>Sprung {step + 1}</b> blinkt. {dirOk ? 'Wie groß ist er?' : 'Geht er vorwärts oder rückwärts?'}
      </p>
      <div className="row left">
        {dirOk ? (
          sizes.map((n) => (
            <button type="button" key={n} className="btn soft" onClick={() => pickSize(n)}>
              {n}
            </button>
          ))
        ) : (
          <>
            <button type="button" className="btn soft" onClick={() => pickDir(-1)}>
              ← rückwärts (−)
            </button>
            <button type="button" className="btn soft" onClick={() => pickDir(1)}>
              vorwärts (+) →
            </button>
          </>
        )}
      </div>
      {msg && <p>{msg}</p>}
    </div>
  );
}
