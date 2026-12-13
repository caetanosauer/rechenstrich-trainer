import { useState } from 'react';
import { Feedback, Merke } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { strategyFinding } from '../core/check';
import { beschreibung } from '../core/strategy';
import type { Finding, Variant } from '../core/types';
import { useSession } from '../session';
import { zuordnenSet, type ZuordnenSet } from '../worksheet/sheet';

const LETTERS = ['A', 'B', 'C'];

export function Zuordnen() {
  const { rng, opPref } = useSession();
  const make = () => zuordnenSet(rng.int(1, 999999), opPref === 'mix' ? (rng.chance(0.6) ? '-' : '+') : opPref, 2);
  const [state, setState] = useState(() => ({ n: 0, set: make() }));
  return (
    <div className="mode">
      <header className="mode-head">
        <h2>Welche Beschreibung passt zur Rechnung? Verbinde.</h2>
      </header>
      <p className="auftrag">Tippe erst einen Rechenstrich an, dann oben die passende Beschreibung.</p>
      <ZuordnenTask key={state.n} set={state.set} onNext={() => setState({ n: state.n + 1, set: make() })} />
      <Merke />
    </div>
  );
}

function ZuordnenTask({ set, onNext }: { set: ZuordnenSet; onNext(): void }) {
  const { record } = useSession();
  const [assigned, setAssigned] = useState<(Variant | undefined)[]>(() => set.lines.map(() => undefined));
  const [selected, setSelected] = useState<number | null>(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [checks, setChecks] = useState(0);
  const [solved, setSolved] = useState(false);

  const assign = (v: Variant) => {
    if (selected === null || solved) return;
    const next = [...assigned];
    next[selected] = v;
    setAssigned(next);
    setWrong(wrong.filter((i) => i !== selected));
    const open = next.findIndex((x) => x === undefined);
    setSelected(open === -1 ? null : open);
  };

  const check = () => {
    if (solved) return onNext();
    if (assigned.some((x) => x === undefined)) {
      return setFindings([{ mistake: 'sonstiges', message: 'Ordne erst jedem Rechenstrich eine Beschreibung zu.' }]);
    }
    const bad: number[] = [];
    const found: Finding[] = [];
    set.lines.forEach((sol, i) => {
      const v = assigned[i]!;
      if (v === sol.variant) return;
      bad.push(i);
      if ((v === 'H') !== (sol.variant === 'H')) {
        const x = strategyFinding(sol.jumps, sol.task.op);
        found.push({ ...x, message: `Rechenstrich ${i + 1}: ${x.message}` });
      } else {
        found.push({
          mistake: 'sonstiges',
          message: `Rechenstrich ${i + 1}: Schau auf den ersten Sprung. Ist er eine Zehnerzahl (erst die Zehner)? Oder landet er auf einem Zehner (zuerst zum Nachbarzehner)?`,
        });
      }
    });
    if (checks === 0) {
      record({ mode: 'zuordnen', ok: bad.length === 0, mistakes: [...new Set(found.map((x) => x.mistake))], tags: ['hs_verwechselt'] });
    }
    setChecks(checks + 1);
    setWrong(bad);
    setFindings(found.slice(0, 2));
    if (bad.length === 0) setSolved(true);
    else setSelected(bad[0]);
  };

  return (
    <>
      <div className="match">
        <div className="match-texts">
          {set.variants.map((v, k) => (
            <button type="button" key={v} className={`match-text col${k}`} onClick={() => assign(v)}>
              <span className="match-badge">{LETTERS[k]}</span>
              {beschreibung(v, set.op)}
            </button>
          ))}
        </div>
        <div className="match-lines">
          {set.lines.map((sol, i) => {
            const v = assigned[i];
            const k = v ? set.variants.indexOf(v) : -1;
            return (
              <button
                type="button"
                key={i}
                className={`match-line ${selected === i ? 'selected' : ''} ${wrong.includes(i) ? 'bad' : ''} ${k >= 0 ? `col${k}` : ''}`}
                onClick={() => !solved && setSelected(i)}
              >
                <span className="match-nr">{i + 1}</span>
                <Rechenstrich start={sol.task.a} jumps={sol.jumps.map((j) => ({ delta: j.delta }))} width={440} tight />
                {k >= 0 && <span className="match-badge">{LETTERS[k]}</span>}
              </button>
            );
          })}
        </div>
      </div>
      {solved ? <Feedback ok={<p>Super, alles richtig zugeordnet!</p>} /> : <Feedback findings={findings} />}
      <div className="row">
        <button type="button" className="btn primary" onClick={check}>
          {solved ? 'Weiter ➜' : 'Prüfen'}
        </button>
      </div>
    </>
  );
}
