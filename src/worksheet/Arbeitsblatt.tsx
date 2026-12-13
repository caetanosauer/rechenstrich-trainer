import type { ReactNode } from 'react';
import { Nr } from '../components/inputs';
import { Rechenstrich } from '../components/Rechenstrich';
import { zehnerEinerSolution } from '../core/check';
import { randomSeed } from '../core/rng';
import { beschreibung, ergaenzen, fmtDelta, fmtTask, opSymbol, resultOf } from '../core/strategy';
import type { Jump, Op } from '../core/types';
import { ergaenzenTasks, sectionTasks, SHEET_TYPES, toQuery, zuordnenSet, type SheetSettings, type SheetType } from './sheet';

const W = 400;
const opWord = (op: Op | 'mix') => (op === '-' ? 'Minusaufgaben' : op === '+' ? 'Plusaufgaben' : 'Aufgaben');
const Blank = ({ wide }: { wide?: boolean }) => <span className={`blank ${wide ? 'wide' : ''}`} />;
const Tick = () => (
  <span className="ws-tick">
    H <i /> S <i />
  </span>
);
const letter = (i: number) => 'ABC'[i];

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="ws-section">
      <h3>
        <Nr n={n} /> {title}
      </h3>
      {children}
    </section>
  );
}

const stepLines = (jumps: Jump[]) =>
  jumps.map((j) => `${j.from} ${opSymbol(j.delta < 0 ? '-' : '+')} ${Math.abs(j.delta)} = ${j.to}`).join(',  ');

export function Arbeitsblatt({ settings: s, onChange }: { settings: SheetSettings; onChange(s: SheetSettings): void }) {
  const set = (patch: Partial<SheetSettings>) => onChange({ ...s, ...patch });
  const toggle = (id: SheetType) => set({ types: s.types.includes(id) ? s.types.filter((x) => x !== id) : [...s.types, id] });
  const types = SHEET_TYPES.map((x) => x.id).filter((id) => s.types.includes(id));
  const tasks = {
    lesen: sectionTasks('lesen', s),
    zeichnen: sectionTasks('zeichnen', s),
    rechenweg: sectionTasks('rechenweg', s),
    ze: sectionTasks('ze', s),
  };
  const erg = ergaenzenTasks(s);
  const zu = zuordnenSet(s.seed + 5000, s.op, s.difficulty);

  const sections: Record<SheetType, (n: number) => ReactNode> = {
    lesen: (n) => (
      <Section key="lesen" n={n} title={`Welche ${opWord(s.op)} wurden gerechnet? Schreibe auf${s.tick ? ' und kreuze an: Mit Hilfsaufgabe (H) oder Schrittweise (S).' : '.'}`}>
        <div className="ws-grid two">
          {tasks.lesen.map((sol, i) => (
            <div className="ws-item" key={i}>
              <Rechenstrich start={sol.task.a} jumps={sol.jumps.map((j) => ({ delta: j.delta }))} width={W} tight />
              <p className="ws-answer">
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                <Blank /> <span className="ws-op" /> <Blank /> = <Blank />
                {s.tick && <Tick />}
              </p>
            </div>
          ))}
        </div>
      </Section>
    ),
    zeichnen: (n) => (
      <Section key="zeichnen" n={n} title={`Löse mit dem Rechenstrich${s.tick ? ' und kreuze an.' : '.'}`}>
        <div className="ws-grid two">
          {tasks.zeichnen.map((sol, i) => (
            <div className="ws-item" key={i}>
              <p className="ws-answer">
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                {fmtTask(sol.task)} = <Blank />
                {s.tick && <Tick />}
              </p>
              <Rechenstrich start={sol.task.a} jumps={[]} startAt={sol.task.op === '-' ? 0.92 : 0.08} width={W} />
            </div>
          ))}
        </div>
      </Section>
    ),
    zuordnen: (n) => (
      <Section key="zuordnen" n={n} title="Welche Beschreibung passt zur Rechnung? Verbinde.">
        <div className="ws-match">
          <div className="ws-match-lines">
            {zu.lines.map((sol, i) => (
              <div className="ws-match-line" key={i}>
                <span className="ws-abc">{i + 1}</span>
                <Rechenstrich start={sol.task.a} jumps={sol.jumps.map((j) => ({ delta: j.delta }))} width={W} tight />
                <span className="dot" />
              </div>
            ))}
          </div>
          <div className="ws-match-texts">
            {zu.variants.map((v, i) => (
              <div className="ws-match-text" key={v}>
                <span className="dot" />
                <p>
                  <b>{letter(i)}</b> {beschreibung(v, zu.op)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Section>
    ),
    rechenweg: (n) => (
      <Section key="rechenweg" n={n} title="Schreibe den Rechenweg auf.">
        <div className="ws-grid three">
          {tasks.rechenweg.map((sol, i) => (
            <div className="ws-item ws-steps" key={i}>
              <p>
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                <b>{fmtTask(sol.task)}</b>
                {s.tick && <Tick />}
              </p>
              {[0, 1].map((k) => (
                <p key={k}>
                  <Blank /> <span className="ws-op" /> <Blank /> = <Blank />
                </p>
              ))}
            </div>
          ))}
        </div>
      </Section>
    ),
    ze: (n) => (
      <Section key="ze" n={n} title="Rechne Zehner und Einer extra.">
        <div className="ws-grid three">
          {tasks.ze.map((sol, i) => (
            <div className="ws-item ws-steps" key={i}>
              <p>
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                <b>{fmtTask(sol.task)}</b> = <Blank />
              </p>
              {[0, 1, 2].map((k) => (
                <p key={k}>
                  <Blank /> {k < 2 ? opSymbol(sol.task.op) : '+'} <Blank /> = <Blank />
                </p>
              ))}
            </div>
          ))}
        </div>
      </Section>
    ),
    ergaenzen: (n) => (
      <Section key="ergaenzen" n={n} title="Löse durch Ergänzen. Springe von der kleineren Zahl vor bis zur größeren.">
        <div className="ws-grid two">
          {erg.map((task, i) => (
            <div className="ws-item" key={i}>
              <p className="ws-answer">
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                {fmtTask(task)} = <Blank />
              </p>
              <Rechenstrich start={task.b} jumps={[]} startAt={0.08} width={W} />
            </div>
          ))}
        </div>
      </Section>
    ),
  };

  const keys: Record<SheetType, (n: number) => ReactNode> = {
    lesen: (n) => (
      <Section key="lesen" n={n} title="Welche Aufgaben wurden gerechnet?">
        <ol className="ws-key">
          {tasks.lesen.map((sol, i) => (
            <li key={i}>
              {fmtTask(sol.task)} = {sol.result} <b>({sol.strategy})</b>
            </li>
          ))}
        </ol>
      </Section>
    ),
    zeichnen: (n) => (
      <Section key="zeichnen" n={n} title="Löse mit dem Rechenstrich (ein möglicher Weg)">
        <div className="ws-grid three">
          {tasks.zeichnen.map((sol, i) => (
            <div className="ws-item" key={i}>
              <p className="ws-keyline">
                <span className="ws-abc">{String.fromCharCode(97 + i)})</span>
                {fmtTask(sol.task)} = {sol.result} <b>({sol.strategy})</b>
              </p>
              <Rechenstrich start={sol.task.a} jumps={sol.jumps.map((j) => ({ delta: j.delta }))} width={W} tight />
            </div>
          ))}
        </div>
      </Section>
    ),
    zuordnen: (n) => (
      <Section key="zuordnen" n={n} title="Welche Beschreibung passt?">
        <ol className="ws-key numbers">
          {zu.lines.map((sol, i) => (
            <li key={i}>
              {sol.task.a} {sol.jumps.map((j) => fmtDelta(j.delta)).join(' ')} → <b>{letter(zu.variants.indexOf(sol.variant))}</b>
            </li>
          ))}
        </ol>
      </Section>
    ),
    rechenweg: (n) => (
      <Section key="rechenweg" n={n} title="Rechenweg (ein möglicher Weg)">
        <ol className="ws-key wide">
          {tasks.rechenweg.map((sol, i) => (
            <li key={i}>
              {fmtTask(sol.task)}: {stepLines(sol.jumps)} <b>({sol.strategy})</b>
            </li>
          ))}
        </ol>
      </Section>
    ),
    ze: (n) => (
      <Section key="ze" n={n} title="Zehner und Einer extra">
        <ol className="ws-key wide">
          {tasks.ze.map((sol, i) => {
            const x = zehnerEinerSolution(sol.task);
            const op = opSymbol(sol.task.op);
            return (
              <li key={i}>
                {fmtTask(sol.task)} = {x.sr}: {x.za} {op} {x.zb} = {x.zr}, {x.ea} {op} {x.eb} = {x.er}, {x.sa} + {x.sb} = {x.sr}
              </li>
            );
          })}
        </ol>
      </Section>
    ),
    ergaenzen: (n) => (
      <Section key="ergaenzen" n={n} title="Ergänzen">
        <ol className="ws-key wide">
          {erg.map((task, i) => (
            <li key={i}>
              {fmtTask(task)} = <b>{resultOf(task)}</b>: {stepLines(ergaenzen(task))}
            </li>
          ))}
        </ol>
      </Section>
    ),
  };

  const head = (title: string, withName: boolean) => (
    <header className="ws-head">
      <h2>{title}</h2>
      {withName && (
        <p>
          Name: <Blank wide /> Datum: {s.date ? <u>{s.date}</u> : <Blank wide />}
        </p>
      )}
    </header>
  );
  const foot = <footer className="ws-foot">Rechenstrich-Trainer · Blatt Nr. {s.seed}</footer>;

  return (
    <div className="ws-layout">
      <form className="ws-settings no-print" onSubmit={(e) => e.preventDefault()}>
        <h2>Arbeitsblatt</h2>
        <fieldset>
          <legend>Aufgabenformate</legend>
          {SHEET_TYPES.map((t) => (
            <label key={t.id} className="check">
              <input type="checkbox" checked={s.types.includes(t.id)} onChange={() => toggle(t.id)} /> {t.label}
            </label>
          ))}
        </fieldset>
        <label>
          Rechenart
          <select value={s.op} onChange={(e) => set({ op: e.target.value as SheetSettings['op'] })}>
            <option value="-">Minus</option>
            <option value="+">Plus</option>
            <option value="mix">Gemischt</option>
          </select>
        </label>
        <label>
          Rechenweg
          <select value={s.strategy} onChange={(e) => set({ strategy: e.target.value as SheetSettings['strategy'] })}>
            <option value="mix">Gemischt (H und S)</option>
            <option value="H">Hilfsaufgabe (H)</option>
            <option value="S">Schrittweise (S)</option>
          </select>
        </label>
        <label>
          Anzahl Aufgaben je Format
          <select value={s.n} onChange={(e) => set({ n: Number(e.target.value) })}>
            {[4, 6, 8, 10, 12].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Schwierigkeit
          <select value={s.difficulty} onChange={(e) => set({ difficulty: Number(e.target.value) as SheetSettings['difficulty'] })}>
            <option value={1}>leicht (kleine zweite Zahl)</option>
            <option value={2}>mittel</option>
            <option value={3}>schwer (bis 100)</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={s.tick} onChange={(e) => set({ tick: e.target.checked })} /> Kästchen „H ☐ / S ☐“ zum Ankreuzen
        </label>
        <label className="check">
          <input type="checkbox" checked={s.key} onChange={(e) => set({ key: e.target.checked })} /> Lösungen auf eigener Seite
        </label>
        <label>
          Titel
          <input type="text" value={s.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label>
          Datum
          <input type="text" value={s.date} placeholder="leer lassen zum Eintragen" onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label>
          Blatt-Nummer (gleiche Nummer = gleiches Blatt)
          <span className="seedrow">
            <input type="number" value={s.seed} min={1} onChange={(e) => set({ seed: Math.max(1, Number(e.target.value) || 1) })} />
            <button type="button" className="btn soft" onClick={() => set({ seed: randomSeed() })}>
              🎲 Neue Aufgaben
            </button>
          </span>
        </label>
        <div className="row left">
          <button type="button" className="btn primary" onClick={() => window.print()}>
            🖨️ Drucken
          </button>
          <button type="button" className="btn soft" onClick={() => window.print()}>
            Als PDF speichern
          </button>
        </div>
        <p className="small">
          PDF: Im Druckdialog als Ziel „Als PDF speichern“ wählen. Papier: A4 hoch. Link zu diesem Blatt:{' '}
          <a href={`#arbeitsblatt?${toQuery(s)}`}>Blatt Nr. {s.seed}</a>
        </p>
      </form>

      <div className="ws-preview">
        <article className="sheet">
          {head(s.title, true)}
          {types.length === 0 && <p className="no-print">Wähle links mindestens ein Aufgabenformat.</p>}
          {types.map((t, i) => sections[t](i + 1))}
          {foot}
        </article>
        {s.key && types.length > 0 && (
          <article className="sheet answer-key">
            {head(`Lösungen: ${s.title}`, false)}
            {types.map((t, i) => keys[t](i + 1))}
            {foot}
          </article>
        )}
      </div>
    </div>
  );
}
