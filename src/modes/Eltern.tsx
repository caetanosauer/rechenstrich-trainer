import { dayKey, mistakeStat, MODE_LABEL, modeStat, practiceDays, type Mode, type Stat } from '../core/progress';
import { MISTAKES } from '../core/types';
import { useSession } from '../session';

const pct = (s: Stat) => (s.accuracy === null ? '–' : `${Math.round(s.accuracy * 100)} %`);
const tone = (s: Stat) => (s.accuracy === null ? '' : s.accuracy >= 0.8 ? 'good' : s.accuracy >= 0.5 ? 'mid' : 'low');
const shortDay = (key: string) => `${key.slice(8, 10)}.${key.slice(5, 7)}.`;
const LEVELS = ['mit Hilfe', 'wenig Hilfe', 'wie im Arbeitsheft'];

/** Parent view: accuracy per mode and per mistake type, overall and per practice day. */
export function Eltern() {
  const { progress, reset } = useSession();
  const { attempts } = progress;
  const days = practiceDays(attempts, 7);
  const modes = Object.keys(MODE_LABEL) as Mode[];

  return (
    <div className="mode eltern">
      <header className="mode-head">
        <h2>Für Eltern: Lernstand</h2>
      </header>
      <p>
        {attempts.length} Aufgaben an {practiceDays(attempts, 9999).length} Tagen. Gezählt wird immer der <b>erste Versuch</b> einer
        Aufgabe. Die Daten bleiben nur auf diesem Gerät.
      </p>

      <h3>Nach Übungsform</h3>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Übung</th>
              <th>Aufgaben</th>
              <th>richtig</th>
              <th>Hilfe-Stufe</th>
              {days.map((d) => (
                <th key={d}>{shortDay(d)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modes.map((m) => {
              const s = modeStat(attempts, m);
              return (
                <tr key={m}>
                  <th>{MODE_LABEL[m]}</th>
                  <td>{s.total}</td>
                  <td className={tone(s)}>{pct(s)}</td>
                  <td>{m === 'sprechen' || m === 'frosch' ? '' : LEVELS[progress.level[m] ?? 0]}</td>
                  {days.map((d) => {
                    const x = modeStat(attempts.filter((a) => dayKey(a.t) === d), m);
                    return (
                      <td key={d} className={tone(x)}>
                        {x.total ? `${x.total - x.errors}/${x.total}` : ''}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Nach Fehlerart</h3>
      <p className="small">
        „vermieden“ heißt: Bei so vielen Aufgaben, in denen dieser Fehler möglich war, ist er <b>nicht</b> passiert. Schwache Bereiche
        kommen automatisch häufiger dran.
      </p>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Fehlerart</th>
              <th>Aufgaben</th>
              <th>vermieden</th>
              <th>letzte 10</th>
              {days.map((d) => (
                <th key={d}>{shortDay(d)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MISTAKES.map((m, i) => {
              const s = mistakeStat(attempts, m.id);
              const recent = mistakeStat(attempts, m.id, 10);
              return (
                <tr key={m.id}>
                  <th>
                    {i < 6 ? `${i + 1}. ` : ''}
                    {m.label}
                  </th>
                  <td>{s.total}</td>
                  <td className={tone(s)}>{pct(s)}</td>
                  <td className={tone(recent)}>{pct(recent)}</td>
                  {days.map((d) => {
                    const x = mistakeStat(attempts.filter((a) => dayKey(a.t) === d), m.id);
                    return (
                      <td key={d} className={tone(x)}>
                        {x.total ? `${x.total - x.errors}/${x.total}` : ''}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Lieblingsweg beim Vergleichen (Entdecken)</h3>
      <p>
        Hilfsaufgabe (H): {progress.vorlieben.H}-mal · Schrittweise (S): {progress.vorlieben.S}-mal. Hier gibt es kein Richtig oder
        Falsch.
      </p>

      <button
        type="button"
        className="btn soft"
        onClick={() => window.confirm('Wirklich den ganzen Lernstand löschen?') && reset()}
      >
        Lernstand zurücksetzen
      </button>
    </div>
  );
}
