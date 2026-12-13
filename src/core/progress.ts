import type { Rng } from './rng';
import type { MistakeId } from './types';

export type Mode = 'lesen' | 'zeichnen' | 'rechenweg' | 'ergaenzen' | 'zuordnen' | 'sprechen' | 'frosch';

export const MODE_LABEL: Record<Mode, string> = {
  lesen: 'Aufgabe finden',
  zeichnen: 'Zeichnen',
  rechenweg: 'Rechenweg',
  ergaenzen: 'Ergänzen',
  zuordnen: 'Zuordnen',
  sprechen: 'Erklären (Sprechsatz)',
  frosch: 'Froschsprung',
};

export interface Attempt {
  /** Timestamp (ms). */
  t: number;
  mode: Mode;
  /** Right on the first try. */
  ok: boolean;
  mistakes: MistakeId[];
  /** Mistake types this task could have exposed. */
  tags: MistakeId[];
}

export interface Progress {
  attempts: Attempt[];
  /** Scaffold level per mode: 0 = with help, 2 = like the workbook. */
  level: Partial<Record<Mode, number>>;
  streak: Partial<Record<Mode, number>>;
  /** Strategy she preferred in "Entdecken" (no right or wrong). */
  vorlieben: { H: number; S: number };
  /** Stars from "Froschsprung"; every ten bring a new animal to the pond. */
  sterne: number;
}

const KEY = 'rechenstrich-trainer-v1';
export const MAX_LEVEL = 2;
const STREAK_TO_LEVEL_UP = 3;

export const emptyProgress = (): Progress => ({ attempts: [], level: {}, streak: {}, vorlieben: { H: 0, S: 0 }, sterne: 0 });

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...emptyProgress(), ...JSON.parse(raw) };
  } catch {
    // Broken or unavailable storage: start fresh.
  }
  return emptyProgress();
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage full or blocked: progress just is not kept.
  }
}

/** Adds an attempt and moves the scaffold level: up after 3 in a row, down after a mistake. */
export function recordAttempt(p: Progress, a: Omit<Attempt, 't'>, now = Date.now()): Progress {
  const level = p.level[a.mode] ?? 0;
  const streak = a.ok ? (p.streak[a.mode] ?? 0) + 1 : 0;
  const up = streak >= STREAK_TO_LEVEL_UP;
  const nextLevel = a.ok ? (up ? Math.min(MAX_LEVEL, level + 1) : level) : Math.max(0, level - 1);
  return {
    ...p,
    // Plain calculation slips are possible in every task.
    attempts: [...p.attempts, { ...a, tags: [...new Set<MistakeId>([...a.tags, 'sonstiges'])], t: now }].slice(-3000),
    level: { ...p.level, [a.mode]: nextLevel },
    streak: { ...p.streak, [a.mode]: up ? 0 : streak },
  };
}

export interface Stat {
  /** Tasks where this could go wrong / where she was asked. */
  total: number;
  errors: number;
  /** 0..1, or null without data. */
  accuracy: number | null;
}

const stat = (total: number, errors: number): Stat => ({ total, errors, accuracy: total ? (total - errors) / total : null });

/** Accuracy for one mistake type over the most recent `window` relevant tasks. */
export function mistakeStat(attempts: Attempt[], id: MistakeId, window = Infinity): Stat {
  const relevant = attempts.filter((a) => a.tags.includes(id) || a.mistakes.includes(id));
  const recent = window === Infinity ? relevant : relevant.slice(-window);
  return stat(recent.length, recent.filter((a) => a.mistakes.includes(id)).length);
}

export function modeStat(attempts: Attempt[], mode: Mode): Stat {
  const list = attempts.filter((a) => a.mode === mode);
  return stat(list.length, list.filter((a) => !a.ok).length);
}

/** Picks the mistake type to practise next: weak or rarely seen areas come up more often. */
export function pickFocus(rng: Rng, attempts: Attempt[], options: MistakeId[]): MistakeId {
  const weights = options.map((id) => {
    const s = mistakeStat(attempts, id, 10);
    const accuracy = s.total < 3 ? 0.5 : s.accuracy!;
    return 1 + 5 * (1 - accuracy);
  });
  let r = rng.next() * weights.reduce((x, y) => x + y, 0);
  for (let i = 0; i < options.length; i++) {
    r -= weights[i];
    if (r <= 0) return options[i];
  }
  return options[options.length - 1];
}

export const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Days with practice, oldest first. */
export function practiceDays(attempts: Attempt[], max = 7): string[] {
  return [...new Set(attempts.map((a) => dayKey(a.t)))].sort().slice(-max);
}
