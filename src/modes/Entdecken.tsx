import { useEffect, useState, type ReactNode } from 'react';
import { Field, Keypad, Merke, OpChoice, useFields } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { generateComparison } from '../core/generator';
import { fmtTask, fmtTotal, helperParts, idee, opSymbol, resultOf, solve, sprechsatz, STRATEGY_NAME } from '../core/strategy';
import type { Op, Solution, Strategy, Task } from '../core/types';
import { useSession } from '../session';

const DONE = 3;
const NONE: Record<Strategy, number> = { S: 0, H: 0 };

export function Entdecken() {
  const { rng, opPref, vote } = useSession();
  const fresh = () => generateComparison(rng, opPref);
  const [task, setTask] = useState<Task>(fresh);
  const [way, setWay] = useState<Strategy>('S');
  const [steps, setSteps] = useState(NONE);
  const [playing, setPlaying] = useState(false);
  const [sVariant, setSVariant] = useState<'ZE' | 'NZ'>('ZE');
  const [choice, setChoice] = useState<Strategy>();
  const [own, setOwn] = useState(false);

  const step = steps[way];
  const setStep = (n: number) => setSteps((x) => ({ ...x, [way]: n }));
  const show = (w: Strategy) => {
    setWay(w);
    setPlaying(false);
  };
  const start = (t: Task) => {
    setTask(t);
    setSteps(NONE);
    setPlaying(false);
    setChoice(undefined);
    setOwn(false);
  };

  useEffect(() => {
    if (!playing) return;
    if (step >= DONE) return setPlaying(false);
    const id = setTimeout(() => setStep(step + 1), 1700);
    return () => clearTimeout(id);
  }, [playing, step, way]);

  const s = solve(task, sVariant) ?? solve(task, 'ZE') ?? solve(task, 'NZ');
  const h = solve(task, 'H');
  const sol = way === 'S' ? s : h;
  const other: Strategy = way === 'S' ? 'H' : 'S';
  const domain = [s, h].flatMap((x) => (x ? x.jumps.map((j) => j.to) : []));
  const { round, corr } = helperParts(task);
  const near = corr <= 3;
  const known = steps.S >= 2 || steps.H >= 2;
  const bothSeen = steps.S >= DONE && steps.H >= DONE;

  return (
    <div className="mode">
      <header className="mode-head">
        <h2>Entdecken: Zwei Wege, ein Ergebnis</h2>
      </header>
      <p className="aufgabe">
        {fmtTask(task)} = <span className={known ? 'ergebnis' : 'ergebnis leer'}>{known ? resultOf(task) : '?'}</span>
      </p>

      <div className="wegwahl">
        <span className="seg">
          {(['S', 'H'] as Strategy[]).map((w) => (
            <button type="button" key={w} className={way === w ? 'on' : ''} aria-pressed={way === w} onClick={() => show(w)}>
              {STRATEGY_NAME[w]}
              {steps[w] >= DONE && ' ✓'}
            </button>
          ))}
        </span>
        {sol && (
          <p className="info">
            <span aria-hidden>ℹ️</span> {idee(sol.variant, task)}
          </p>
        )}
      </div>

      <div className="row">
        <button
          type="button"
          className="btn primary"
          disabled={!sol}
          onClick={() => (step >= DONE ? (setStep(0), setPlaying(true)) : setPlaying(!playing))}
        >
          {playing ? '⏸ Pause' : '▶ Abspielen'}
        </button>
        <button type="button" className="btn soft" disabled={!sol || step >= DONE} onClick={() => setStep(step + 1)}>
          Nächster Schritt ➜
        </button>
        <button type="button" className="btn soft" onClick={() => (setStep(0), setPlaying(false), setChoice(undefined))}>
          ↺ Von vorn
        </button>
        <button type="button" className="btn soft" onClick={() => start(fresh())}>
          🎲 Neue Aufgabe
        </button>
        <button type="button" className="btn soft" onClick={() => setOwn(!own)}>
          ✏️ Eigene Aufgabe
        </button>
      </div>
      {own && <OwnTask onStart={start} />}

      <Panel
        key={way}
        sol={sol}
        step={step}
        domain={domain}
        extra={
          way === 'S' && solve(task, 'ZE') && solve(task, 'NZ') ? (
            <span className="seg small">
              <button type="button" className={sVariant === 'ZE' ? 'on' : ''} onClick={() => setSVariant('ZE')}>
                Erst Zehner, dann Einer
              </button>
              <button type="button" className={sVariant === 'NZ' ? 'on' : ''} onClick={() => setSVariant('NZ')}>
                Zuerst zum Nachbarzehner
              </button>
            </span>
          ) : null
        }
      />

      {step >= DONE && s && h && steps[other] < DONE && (
        <div className="row">
          <button type="button" className="btn primary" onClick={() => show(other)}>
            Und jetzt: {STRATEGY_NAME[other]} ➜
          </button>
        </div>
      )}
      {bothSeen && <Merke />}
      {bothSeen && (
        <section className="vergleich">
          <p className="gleich">⭐ Beide Wege landen bei {resultOf(task)}!</p>
          <h3>Welcher Weg ist für dich einfacher? Warum?</h3>
          <div className="row">
            {(['S', 'H'] as Strategy[]).map((x) => (
              <button
                type="button"
                key={x}
                className={`btn big ${choice === x ? 'primary' : 'soft'}`}
                onClick={() => {
                  if (!choice) vote(x);
                  setChoice(x);
                }}
              >
                {x === 'S' ? 'Schrittweise (S)' : 'Hilfsaufgabe (H)'}
              </button>
            ))}
          </div>
          {choice === 'S' && (
            <p className="feedback good">
              Schrittweise geht immer: Du springst nur in eine Richtung.{' '}
              {near
                ? `Tipp: Schau auf die Einer! ${task.b} liegt ganz nah bei ${round}. Da ist die Hilfsaufgabe oft schneller – probier sie beim nächsten Mal aus!`
                : `Und schau auf die Einer: Mit ${round} statt ${task.b} hättest du ${corr} zu viel. Da ist schrittweise oft einfacher.`}
            </p>
          )}
          {choice === 'H' && (
            <p className="feedback good">
              {near
                ? `Gute Idee! ${task.b} ist fast ${round}. Mit dem glatten Zehner rechnest du schnell – du darfst nur den kleinen Korrektursprung nicht vergessen.`
                : `Das geht! Schau aber auf die Einer: Von ${task.b} bis ${round} sind es ${corr}. Bei so einer großen Korrektur ist schrittweise oft einfacher.`}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function Panel({ sol, step, domain, extra }: { sol: Solution | null; step: number; domain: number[]; extra?: ReactNode }) {
  if (!sol) {
    return (
      <div className="card">
        <p>Dieser Rechenweg passt bei dieser Aufgabe nicht gut.</p>
      </div>
    );
  }
  const shown = sol.jumps.slice(0, step);
  return (
    <div className="card weg">
      {extra}
      <Rechenstrich
        start={sol.task.a}
        domain={domain}
        jumps={shown.map((j, i) => ({ delta: j.delta, draw: i === step - 1 }))}
        total={step >= DONE ? fmtTotal(sol.jumps.map((j) => j.delta)) : null}
        colorDirs
      />
      <ol className="schritte">
        {sol.jumps.map((j, i) => (
          <li key={i} className={i < step ? '' : 'hidden'}>
            {j.from} {opSymbol(j.delta < 0 ? '-' : '+')} {Math.abs(j.delta)} = <b>{j.to}</b>
          </li>
        ))}
      </ol>
      <p className={`satz ${step >= sol.jumps.length ? '' : 'hidden'}`}>„{sprechsatz(sol).join(' ')}“</p>
    </div>
  );
}

function OwnTask({ onStart }: { onStart(t: Task): void }) {
  const f = useFields(['a', 'b']);
  const [op, setOp] = useState<Op>('-');
  const [msg, setMsg] = useState('');
  const go = () => {
    const a = f.num('a');
    const b = f.num('b');
    if (a === undefined || b === undefined) return setMsg('Trage zwei Zahlen ein.');
    const t: Task = { a, op, b };
    const r = resultOf(t);
    if (a > 100 || r < 0 || r > 100) return setMsg('Die Zahlen und das Ergebnis müssen zwischen 0 und 100 liegen.');
    if (b < 11 || b % 10 === 0) return setMsg('Die zweite Zahl soll zweistellig sein und Einer haben, zum Beispiel 27.');
    onStart(t);
  };
  return (
    <div className="step">
      <div className="equation">
        <Field f={f} id="a" />
        <OpChoice value={op} onChange={setOp} />
        <Field f={f} id="b" />
        <button type="button" className="btn primary" onClick={go}>
          Los!
        </button>
      </div>
      {msg && <p className="feedback hint">{msg}</p>}
      <Keypad f={f} onEnter={go} />
    </div>
  );
}
