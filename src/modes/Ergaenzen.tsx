import { useState } from 'react';
import { Feedback, Field, Keypad, LevelDots, Merke, useFields } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { checkErgaenzen } from '../core/check';
import { generateErgaenzen, type Difficulty } from '../core/generator';
import { ergaenzen, fmtTask, MERKSATZ_ERGAENZEN, resultOf } from '../core/strategy';
import type { Finding, Task } from '../core/types';
import { useSession, useTaskFlow } from '../session';

export function Ergaenzen() {
  const { progress, rng } = useSession();
  const tasks = useTaskFlow<Task>(
    'ergaenzen',
    () => generateErgaenzen(rng, ((progress.level.ergaenzen ?? 0) + 1) as Difficulty),
    () => generateErgaenzen(rng, 1),
  );
  return (
    <div className="mode">
      <header className="mode-head">
        <h2>Löse durch Ergänzen.</h2>
        <LevelDots level={tasks.level} />
      </header>
      {tasks.retry && (
        <p className="auftrag">
          <span className="badge">Gleich noch einmal – mit Hilfe</span>
        </p>
      )}
      <ErgaenzenTask key={tasks.n} task={tasks.sol} level={tasks.level} onNext={tasks.next} />
      <Merke text={MERKSATZ_ERGAENZEN} />
    </div>
  );
}

/** Level 0: line and steps. Level 1: line only. Level 2: just the task, the line appears after a mistake. */
function ErgaenzenTask({ task, level, onNext }: { task: Task; level: number; onNext(hadMistake: boolean): void }) {
  const { record } = useSession();
  const { a, b } = task;
  const jumps = ergaenzen(task);
  const result = resultOf(task);
  // The level can change after the first check; the layout should not.
  const [startLevel] = useState(level);
  const withSteps = startLevel === 0;
  const stepIds = withSteps ? jumps.map((_, i) => `j${i}`) : [];
  const f = useFields([...stepIds, 'result']);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [checks, setChecks] = useState(0);
  const [hadMistake, setHadMistake] = useState(false);
  const [incomplete, setIncomplete] = useState(false);
  const [solved, setSolved] = useState(false);
  const [shown, setShown] = useState(false);

  const check = () => {
    if (solved) return onNext(hadMistake);
    if ([...stepIds, 'result'].some((id) => f.num(id) === undefined)) return setIncomplete(true);
    setIncomplete(false);
    const r = checkErgaenzen(task, { steps: withSteps ? stepIds.map(f.num) : undefined, result: f.num('result') });
    if (checks === 0) {
      record({
        mode: 'ergaenzen',
        ok: r.correct,
        mistakes: r.findings.map((x) => x.mistake),
        tags: jumps.length === 2 ? ['sprung_ignoriert'] : [],
      });
    }
    setChecks(checks + 1);
    setFindings(r.findings);
    if (!r.correct) return setHadMistake(true);
    setSolved(true);
    f.setActive(null);
  };

  const showSolution = () => {
    f.set({ ...Object.fromEntries(stepIds.map((id, i) => [id, String(jumps[i].delta)])), result: String(result) }, null);
    setFindings([]);
    setShown(true);
    setSolved(true);
  };

  const bad = (id: string) => findings.some((x) => x.field === id);
  const label = (i: number) => {
    const typed = f.values[`j${i}`];
    return solved ? undefined : typed ? `+${typed}` : null;
  };

  return (
    <>
      <div className="card">
        {withSteps && !solved && (
          <p>
            {b} und {a} liegen nah beieinander. Statt {b} wegzunehmen, frage ich: <b>Wie viel fehlt von {b} bis {a}?</b>
          </p>
        )}
        {(startLevel < 2 || checks > 0) && (
          <Rechenstrich
            start={b}
            jumps={jumps.map((j, i) => ({ delta: j.delta, label: label(i), flash: findings[0]?.flashJump === i }))}
            total={solved ? String(result) : null}
            colorDirs={withSteps}
          />
        )}
        {withSteps &&
          jumps.map((j, i) => (
            <p className="equation" key={i}>
              <span className="eq">{j.from} +</span>
              <Field f={f} id={`j${i}`} bad={bad(`j${i}`)} locked={solved} />
              <span className="eq">= {j.to}</span>
            </p>
          ))}
        <p className="equation">
          <span className="eq">{fmtTask(task)} =</span>
          <Field f={f} id="result" bad={bad('result')} locked={solved} />
        </p>
      </div>

      {incomplete && <p className="feedback hint">Fülle alle Kästchen aus.</p>}
      {solved ? (
        <Feedback
          ok={
            <p>
              {shown ? 'So geht es:' : 'Richtig!'} Von {b} bis {a} {result === 1 ? 'fehlt' : 'fehlen'} {result}, also ist {fmtTask(task)} = {result}.
            </p>
          }
        />
      ) : (
        <Feedback findings={findings} />
      )}
      <div className="row">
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
