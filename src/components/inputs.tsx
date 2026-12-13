import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MERKSATZ, opSymbol } from '../core/strategy';
import type { Finding, Op, Strategy } from '../core/types';

/** Number boxes filled by the on-screen keypad (or a real keyboard). */
export interface Fields {
  values: Record<string, string>;
  active: string | null;
  setActive(id: string | null): void;
  press(key: string): void;
  num(id: string): number | undefined;
  set(values: Record<string, string>, active?: string | null): void;
}

export function useFields(order: string[], initial: Record<string, string> = {}, locked: string[] = []): Fields {
  const free = order.filter((id) => !locked.includes(id));
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [active, setActive] = useState<string | null>(free[0] ?? null);
  const ref = useRef({ free, active, values });
  ref.current = { free, active, values };

  const press = (key: string) => {
    const { free, active, values } = ref.current;
    if (key === 'next') {
      const i = active ? free.indexOf(active) : -1;
      setActive(free[(i + 1) % free.length] ?? null);
      return;
    }
    if (!active) return;
    const old = values[active] ?? '';
    const value = key === 'del' ? old.slice(0, -1) : old.length >= 3 ? old : old + key;
    setValues({ ...values, [active]: value });
  };

  return {
    values,
    active,
    setActive,
    press,
    num: (id) => (values[id] ? Number(values[id]) : undefined),
    set: (v, a) => {
      setValues(v);
      if (a !== undefined) setActive(a);
    },
  };
}

export function Field({ f, id, bad, locked, wide }: { f: Fields; id: string; bad?: boolean; locked?: boolean; wide?: boolean }) {
  const cls = ['field', f.active === id && !locked ? 'active' : '', bad ? 'bad' : '', locked ? 'locked' : '', wide ? 'wide' : ''];
  return (
    <button type="button" className={cls.join(' ')} disabled={locked} onClick={() => f.setActive(id)} aria-label="Zahl eingeben">
      {f.values[id] || ' '}
    </button>
  );
}

export function Keypad({ f, onEnter }: { f: Fields; onEnter?: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey) return;
      if (/^[0-9]$/.test(e.key)) f.press(e.key);
      else if (e.key === 'Backspace') f.press('del');
      else if (e.key === 'Tab') {
        e.preventDefault();
        f.press('next');
      } else if (e.key === 'Enter' && onEnter) {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="keypad no-print">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => (
        <button type="button" key={k} onClick={() => f.press(k)}>
          {k}
        </button>
      ))}
      <button type="button" className="key-soft" onClick={() => f.press('del')} aria-label="Löschen">
        ⌫
      </button>
      <button type="button" onClick={() => f.press('0')}>
        0
      </button>
      <button type="button" className="key-soft" onClick={() => f.press('next')} aria-label="Nächstes Feld">
        ➜
      </button>
    </div>
  );
}

export function OpChoice({ value, onChange, bad, locked }: { value?: Op; onChange(op: Op): void; bad?: boolean; locked?: boolean }) {
  return (
    <span className={`opchoice ${bad ? 'bad' : ''}`}>
      {(['-', '+'] as Op[]).map((op) => (
        <button type="button" key={op} disabled={locked} className={value === op ? 'on' : ''} onClick={() => onChange(op)}>
          {opSymbol(op)}
        </button>
      ))}
    </span>
  );
}

/** Tick boxes like in the workbook: H ☐ S ☐. */
export function TickHS({ value, onChange, bad }: { value?: Strategy; onChange(s: Strategy): void; bad?: boolean }) {
  return (
    <span className={`tick ${bad ? 'bad' : ''}`}>
      {(['H', 'S'] as Strategy[]).map((s) => (
        <button type="button" key={s} className={value === s ? 'on' : ''} onClick={() => onChange(s)} aria-pressed={value === s}>
          <b>{s}</b>
          <span className="tickbox">{value === s ? '✗' : ''}</span>
        </button>
      ))}
    </span>
  );
}

export function Feedback({ findings, ok, children }: { findings?: Finding[]; ok?: ReactNode; children?: ReactNode }) {
  if (ok) {
    return (
      <div className="feedback good" role="status">
        <span className="fb-icon">⭐</span>
        <div>
          {ok}
          {children}
        </div>
      </div>
    );
  }
  if (!findings?.length) return null;
  return (
    <div className="feedback hint" role="status">
      <span className="fb-icon">🔎</span>
      <div>
        {findings.map((f, i) => (
          <p key={i}>{f.message}</p>
        ))}
        {children}
      </div>
    </div>
  );
}

export function Merke({ text = MERKSATZ }: { text?: string }) {
  return (
    <aside className="merke">
      <b>Merke:</b> {text}
    </aside>
  );
}

/** Numbered square like the task numbers in the workbook. */
export function Nr({ n }: { n: number | string }) {
  return <span className="nr">{n}</span>;
}

export function LevelDots({ level }: { level: number }) {
  return (
    <span className="level" title={['Mit Hilfe', 'Mit wenig Hilfe', 'Wie im Arbeitsheft'][level]}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i <= level ? 'on' : ''} />
      ))}
    </span>
  );
}
