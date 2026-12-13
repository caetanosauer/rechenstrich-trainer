import { useEffect, useMemo, useState } from 'react';
import { Menu } from './components/Menu';
import { randomSeed } from './core/rng';
import { Eltern } from './modes/Eltern';
import { Entdecken } from './modes/Entdecken';
import { Ergaenzen } from './modes/Ergaenzen';
import { Frosch } from './modes/Frosch';
import { Lesen } from './modes/Lesen';
import { Rechenweg } from './modes/Rechenweg';
import { Zeichnen } from './modes/Zeichnen';
import { Zuordnen } from './modes/Zuordnen';
import { useSession, type OpPref } from './session';
import { Arbeitsblatt } from './worksheet/Arbeitsblatt';
import { fromQuery, toQuery, type SheetSettings } from './worksheet/sheet';

const ROUTES = [
  { id: 'entdecken', label: 'Entdecken', icon: '🔍' },
  { id: 'lesen', label: 'Aufgabe finden', icon: '👀' },
  { id: 'zeichnen', label: 'Zeichnen', icon: '✏️' },
  { id: 'rechenweg', label: 'Rechenweg', icon: '📝' },
  { id: 'ergaenzen', label: 'Ergänzen', icon: '🧩' },
  { id: 'zuordnen', label: 'Zuordnen', icon: '🔗' },
  { id: 'frosch', label: 'Froschsprung', icon: '🐸' },
  { id: 'arbeitsblatt', label: 'Arbeitsblätter', icon: '🖨️' },
  { id: 'eltern', label: 'Lernstand', icon: '📊' },
] as const;
type Route = (typeof ROUTES)[number]['id'];

const parseHash = (): [Route, string] => {
  const [route, query = ''] = window.location.hash.slice(1).split('?');
  return [ROUTES.some((r) => r.id === route) ? (route as Route) : 'lesen', query];
};

export function App() {
  const { opPref, setOpPref } = useSession();
  const [[route, query], setLoc] = useState(parseHash);
  const seed = useMemo(randomSeed, []);
  const [sheet, setSheet] = useState<SheetSettings>(() => fromQuery(route === 'arbeitsblatt' ? query : '', seed));

  useEffect(() => {
    const onHash = () => {
      const loc = parseHash();
      setLoc(loc);
      if (loc[0] === 'arbeitsblatt' && loc[1]) setSheet(fromQuery(loc[1], seed));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [seed]);

  const changeSheet = (s: SheetSettings) => {
    setSheet(s);
    window.history.replaceState(null, '', `#arbeitsblatt?${toQuery(s)}`);
  };

  const page = ROUTES.find((r) => r.id === route)!;
  const practice = route !== 'arbeitsblatt' && route !== 'eltern';
  return (
    <>
      <header className="app-header no-print">
        <Menu items={ROUTES} current={route} />
        <div className="app-title">
          <h1>Rechenstrich-Trainer</h1>
          <p>
            <span aria-hidden>{page.icon}</span> {page.label}
          </p>
        </div>
        {practice && route !== 'ergaenzen' && (
          <span className="seg" title="Rechenart">
            {(
              [
                ['-', 'Minus'],
                ['+', 'Plus'],
                ['mix', 'Gemischt'],
              ] as [OpPref, string][]
            ).map(([op, label]) => (
              <button type="button" key={op} className={opPref === op ? 'on' : ''} onClick={() => setOpPref(op)}>
                {label}
              </button>
            ))}
          </span>
        )}
      </header>
      <main key={practice ? opPref : 'x'}>
        {route === 'entdecken' && <Entdecken />}
        {route === 'lesen' && <Lesen />}
        {route === 'zeichnen' && <Zeichnen />}
        {route === 'rechenweg' && <Rechenweg />}
        {route === 'ergaenzen' && <Ergaenzen />}
        {route === 'zuordnen' && <Zuordnen />}
        {route === 'frosch' && <Frosch />}
        {route === 'arbeitsblatt' && <Arbeitsblatt settings={sheet} onChange={changeSheet} />}
        {route === 'eltern' && <Eltern />}
      </main>
    </>
  );
}
