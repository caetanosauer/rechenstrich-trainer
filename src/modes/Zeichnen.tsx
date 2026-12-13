import { useState } from 'react';
import { Feedback, Field, Keypad, LevelDots, Merke, TickHS, useFields } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { Sprechen } from '../components/Sprechen';
import { checkFertig, checkLandung, checkSprungrichtung, strategyFinding } from '../core/check';
import { generateTask } from '../core/generator';
import { pickFocus } from '../core/progress';
import { classifyJumps, fmtTask, fmtTotal, helperParts, opSymbol, sign, solve, STRATEGY_NAME, words } from '../core/strategy';
import type { Finding, MistakeId, Solution, Strategy } from '../core/types';
import { difficultyFor, useSession, useTasks } from '../session';

const FOCI: MistakeId[] = ['korrektur_vergessen', 'korrektur_falsch', 'reihenfolge', 'hs_verwechselt'];
const MAX_JUMPS = 4;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function Zeichnen() {
  const { progress, rng, opPref } = useSession();
  const make = () => {
    const focus = pickFocus(rng, progress.attempts, FOCI);
    const strategy = focus.startsWith('korrektur') ? 'H' : focus === 'reihenfolge' ? 'S' : 'mix';
    return generateTask(rng, { op: opPref, strategy, difficulty: difficultyFor(progress.level.zeichnen ?? 0) });
  };
  const tasks = useTasks('zeichnen', make);
  return (
    <div className="mode">
      <header className="mode-head">
        <h2>Löse mit dem Rechenstrich und kreuze an.</h2>
        <LevelDots level={tasks.level} />
      </header>
      {tasks.retry && (
        <p className="auftrag">
          <span className="badge">Gleich noch einmal – mit Hilfe</span>
        </p>
      )}
      <ZeichnenTask key={tasks.n} sol={tasks.sol} level={tasks.level} onNext={tasks.next} />
      <Merke />
    </div>
  );
}

type Phase = 'size' | 'dir' | 'land' | 'more' | 'tick' | 'speak' | 'done';

function ZeichnenTask({ sol, level, onNext }: { sol: Solution; level: number; onNext(hadMistake: boolean): void }) {
  const { record } = useSession();
  const { task, result } = sol;
  const s = sign(task.op);
  const w = words(task.op);
  const f = useFields(['size', 'land']);
  const [jumps, setJumps] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('size');
  const [finding, setFinding] = useState<Finding | null>(null);
  const [mistakes, setMistakes] = useState<MistakeId[]>([]);
  const [strategy, setStrategy] = useState<Strategy>();

  const landed = phase === 'land' ? jumps.slice(0, -1) : jumps;
  const current = task.a + landed.reduce((a, b) => a + b, 0);
  const moved = (current - task.a) * s;
  const fail = (x: Finding) => {
    setFinding(x);
    setMistakes((m) => [...m, x.mistake]);
  };
  const goto = (p: Phase, active: string | null = null) => {
    setPhase(p);
    f.set({}, active);
  };

  const setSize = (n?: number) => {
    if (!n) return;
    setFinding(null);
    f.set({ size: String(n) }, null);
    setPhase('dir');
  };

  const pickDir = (dir: 1 | -1) => {
    const size = f.num('size')!;
    const to = current + dir * size;
    const x = checkSprungrichtung(task, current, dir, jumps.length);
    if (x) return fail(x);
    if (to < 0 || to > 100) {
      return setFinding({ mistake: 'sonstiges', message: `So landest du außerhalb vom Hunderterraum. Wähle einen kleineren Sprung als ${size}.` });
    }
    setFinding(null);
    setJumps([...jumps, dir * size]);
    goto('land', 'land');
  };

  const checkLand = () => {
    const n = f.num('land');
    if (n === undefined) return;
    const delta = jumps[jumps.length - 1];
    const x = checkLandung(current, delta, n);
    if (x) {
      f.set({}, 'land');
      return fail(x);
    }
    setFinding(null);
    goto(current + delta === result ? 'tick' : 'more');
  };

  const fertig = () => {
    const x = checkFertig(task, jumps.map((delta) => ({ delta })));
    if (x) fail(x);
  };

  const undo = () => {
    setFinding(null);
    setJumps(jumps.slice(0, -1));
    goto('size', 'size');
  };

  const real = classifyJumps(jumps.map((delta) => ({ delta })));
  // Say-aloud sentence only if her jumps are one of the book's two-step ways.
  const spoken = (['H', 'ZE', 'NZ'] as const)
    .map((v) => solve(task, v))
    .find((x) => x && x.jumps.length === jumps.length && x.jumps.every((j, i) => j.delta === jumps[i]));
  const checkTick = () => {
    if (!strategy) return;
    let all = mistakes;
    if (strategy !== real) {
      const x = strategyFinding(jumps.map((delta) => ({ delta })), task.op);
      all = [...mistakes, x.mistake];
      setMistakes(all);
      setStrategy(real);
      setFinding(x);
    } else setFinding(null);
    const tags: MistakeId[] = ['reihenfolge', 'hs_verwechselt'];
    if (sol.variant === 'H' || task.b % 10 >= 7) tags.push('korrektur_vergessen', 'korrektur_falsch');
    record({ mode: 'zeichnen', ok: all.length === 0, mistakes: [...new Set(all)], tags });
    setPhase(spoken ? 'speak' : 'done');
  };

  // Scale: start number sits near the right for minus, near the left for plus.
  const far = clamp(task.a + s * (helperParts(task).round + 3));
  const near = clamp(task.a - s * 8);
  const finished = phase === 'tick' || phase === 'speak' || phase === 'done';
  const showHelp = !finished && jumps.length > 0 && phase !== 'land' && (level === 0 || (level === 1 && mistakes.length > 0));

  return (
    <>
      <div className="card">
        <p className="aufgabe">
          {fmtTask(task)} = <span className={finished ? 'ergebnis' : 'ergebnis leer'}>{finished ? result : '?'}</span>
          {finished && <TickHS value={strategy} onChange={(x) => phase === 'tick' && setStrategy(x)} />}
        </p>
        <Rechenstrich
          start={task.a}
          domain={[far, near]}
          jumps={jumps.map((delta, i) => ({ delta, landing: phase === 'land' && i === jumps.length - 1 ? '?' : undefined }))}
          total={finished && jumps.length > 1 ? fmtTotal(jumps) : null}
          colorDirs={level === 0}
          onPick={phase === 'dir' ? pickDir : undefined}
        />
        {showHelp && (
          <p className="stand">
            Schon {w.getan}: <b>{moved}</b>. Es sollen <b>{task.b}</b> sein.{' '}
            {moved > task.b ? <b className="warn">Das sind {moved - task.b} zu viel!</b> : <>Es fehlen noch <b>{task.b - moved}</b>.</>}
          </p>
        )}
      </div>

      {phase === 'size' && (
        <div className="step">
          <p>
            <b>Sprung {jumps.length + 1}:</b> Wie groß soll dein Sprung sein?
          </p>
          <div className="row left">
            <Field f={f} id="size" />
            <button type="button" className="btn primary" onClick={() => setSize(f.num('size'))}>
              Sprung setzen
            </button>
            {jumps.length > 0 && (
              <button type="button" className="btn soft" onClick={undo}>
                ↩ Letzten Sprung löschen
              </button>
            )}
          </div>
          {level === 0 && (
            <div className="chips">
              {[10, 20, 30, 40, 50].map((n) => (
                <button type="button" key={n} className="chip" onClick={() => setSize(n)}>
                  {n}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === 'dir' && (
        <div className="step">
          <p>
            <b>Sprung {jumps.length + 1}</b> ist {f.values.size} groß. In welche Richtung springst du? Tippe auf den Rechenstrich oder
            auf einen Knopf.
          </p>
          <div className="row left">
            <button type="button" className="btn big back" onClick={() => pickDir(-1)}>
              ← zurück (−{f.values.size})
            </button>
            <button type="button" className="btn big fwd" onClick={() => pickDir(1)}>
              vor (+{f.values.size}) →
            </button>
            <button type="button" className="btn soft" onClick={() => goto('size', 'size')}>
              Andere Größe
            </button>
          </div>
        </div>
      )}

      {phase === 'land' && (
        <div className="step">
          <p>
            Wo landest du? {current} {opSymbol(jumps[jumps.length - 1] < 0 ? '-' : '+')} {Math.abs(jumps[jumps.length - 1])} ={' '}
          </p>
          <div className="row left">
            <Field f={f} id="land" />
            <button type="button" className="btn primary" onClick={checkLand}>
              Prüfen
            </button>
            <button type="button" className="btn soft" onClick={undo}>
              ↩ Sprung löschen
            </button>
          </div>
        </div>
      )}

      {phase === 'more' && (
        <div className="step">
          <p>Du stehst jetzt bei {current}. Bist du schon fertig?</p>
          <div className="row left">
            {jumps.length < MAX_JUMPS && (
              <button type="button" className="btn primary" onClick={() => goto('size', 'size')}>
                Noch ein Sprung
              </button>
            )}
            <button type="button" className="btn soft" onClick={fertig}>
              Fertig!
            </button>
            <button type="button" className="btn soft" onClick={undo}>
              ↩ Letzten Sprung löschen
            </button>
          </div>
        </div>
      )}

      {phase === 'tick' && (
        <div className="step">
          <p>
            ⭐ Geschafft, du bist bei {result} gelandet! Wie hast du gerechnet? Kreuze oben an: <b>H</b> oder <b>S</b>.
          </p>
          <button type="button" className="btn primary" onClick={checkTick} disabled={!strategy}>
            Prüfen
          </button>
        </div>
      )}

      <Feedback findings={finding ? [finding] : []} />

      {phase === 'speak' && spoken && <Sprechen sol={spoken} onDone={() => setPhase('done')} />}
      {phase === 'done' && (
        <>
          {!finding && (
            <Feedback ok={<p>Richtig! {fmtTask(task)} = {result}. {STRATEGY_NAME[real]}.</p>} />
          )}
          <div className="row">
            <button type="button" className="btn primary" onClick={() => onNext(mistakes.length > 0)}>
              Weiter ➜
            </button>
          </div>
        </>
      )}
      {(phase === 'size' || phase === 'land') && <Keypad f={f} onEnter={phase === 'size' ? () => setSize(f.num('size')) : checkLand} />}
    </>
  );
}
