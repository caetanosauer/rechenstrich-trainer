import { useEffect, useState } from 'react';
import { Merke } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { generateComparison } from '../core/generator';
import { fmtTask, fmtTotal, helperParts, idee, opSymbol, resultOf, solve, sprechsatz, STRATEGY_NAME } from '../core/strategy';
import type { Solution, Strategy, Task } from '../core/types';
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

  const step = steps[way];
  const setStep = (n: number) => setSteps((x) => ({ ...x, [way]: n }));
  const show = (w: Strategy) => {
    setWay(w);
    setPlaying(false);
  };
  const newTask = () => {
    setTask(fresh());
    setSteps(NONE);
    setPlaying(false);
    setChoice(undefined);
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
        <h2>Schau dir beide Rechenwege an: Welcher ist einfacher?</h2>
      </header>
      <section className="wegwahl">
        <h3>Wähle einen Rechenweg:</h3>
        <div className="wegwahl-row">
          <div className="wegwahl-buttons">
            <span className="seg">
              {(['S', 'H'] as Strategy[]).map((w) => (
                <button type="button" key={w} className={way === w ? 'on' : ''} aria-pressed={way === w} onClick={() => show(w)}>
                  {STRATEGY_NAME[w]}
                  {steps[w] >= DONE && ' ✓'}
                </button>
              ))}
            </span>
            {way === 'S' && solve(task, 'ZE') && solve(task, 'NZ') && (
              <span className="seg small">
                <button type="button" className={sVariant === 'ZE' ? 'on' : ''} onClick={() => setSVariant('ZE')}>
                  Erst Zehner, dann Einer
                </button>
                <button type="button" className={sVariant === 'NZ' ? 'on' : ''} onClick={() => setSVariant('NZ')}>
                  Zuerst zum Nachbarzehner
                </button>
              </span>
            )}
          </div>
          {sol && (
            <p className="info">
              <span aria-hidden>ℹ️</span> {idee(sol.variant, task)}
            </p>
          )}
        </div>
      </section>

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
        <button type="button" className="btn soft" onClick={newTask}>
          🎲 Neue Aufgabe
        </button>
      </div>

      <p className="aufgabe">
        {fmtTask(task)} = <span className={known ? 'ergebnis' : 'ergebnis leer'}>{known ? resultOf(task) : '?'}</span>
      </p>

      <Panel
        key={`${way} ${fmtTask(task)}`}
        sol={sol}
        step={step}
        domain={domain}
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

function Panel({ sol, step, domain }: { sol: Solution | null; step: number; domain: number[] }) {
  const [explain, setExplain] = useState(false);
  if (!sol) {
    return (
      <div className="card">
        <p>Dieser Rechenweg passt bei dieser Aufgabe nicht gut.</p>
      </div>
    );
  }
  const shown = sol.jumps.slice(0, step);
  const done = step >= sol.jumps.length;
  return (
    <div className="card weg">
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
            <span className="sprung">Sprung {i + 1}:</span> {j.from} {opSymbol(j.delta < 0 ? '-' : '+')} {Math.abs(j.delta)} = <b>{j.to}</b>
          </li>
        ))}
      </ol>
      <button type="button" className={`link ${done ? '' : 'hidden'}`} aria-expanded={explain} onClick={() => setExplain(!explain)}>
        💬 {explain ? 'Erklärung ausblenden' : 'Erklärung zeigen'}
      </button>
      {done && explain && <p className="satz">„{sprechsatz(sol).join(' ')}“</p>}
    </div>
  );
}
