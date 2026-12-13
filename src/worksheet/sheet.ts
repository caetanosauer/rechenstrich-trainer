import { distinctSet, generateErgaenzen, generateExtra, generateSet, type Difficulty, type GenOptions } from '../core/generator';
import { makeRng } from '../core/rng';
import type { Op, Solution, Strategy, Task, Variant } from '../core/types';

export type SheetType = 'lesen' | 'zeichnen' | 'zuordnen' | 'rechenweg' | 'ze' | 'ergaenzen';

export const SHEET_TYPES: { id: SheetType; label: string }[] = [
  { id: 'lesen', label: 'Aufgabe finden: Welche Aufgabe wurde gerechnet?' },
  { id: 'zeichnen', label: 'Zeichnen: Löse mit dem Rechenstrich' },
  { id: 'zuordnen', label: 'Zuordnen: Welche Beschreibung passt?' },
  { id: 'rechenweg', label: 'Rechenweg aufschreiben' },
  { id: 'ze', label: 'Zehner und Einer extra' },
  { id: 'ergaenzen', label: 'Ergänzen (nur Minus)' },
];

export interface SheetSettings {
  types: SheetType[];
  op: Op | 'mix';
  strategy: Strategy | 'mix';
  n: number;
  difficulty: Difficulty;
  /** Print the "H ☐ / S ☐" tick boxes. */
  tick: boolean;
  /** Add the answer key on a separate page. */
  key: boolean;
  title: string;
  date: string;
  seed: number;
}

export const defaultSettings = (seed: number): SheetSettings => ({
  types: ['lesen', 'zeichnen'],
  op: '-',
  strategy: 'mix',
  n: 8,
  difficulty: 2,
  tick: true,
  key: true,
  title: 'Aufgaben am Rechenstrich',
  date: '',
  seed,
});

/** Settings live in the URL hash, so a sheet can be bookmarked and regenerated. */
export function toQuery(s: SheetSettings): string {
  const q = new URLSearchParams({
    t: s.types.join(','),
    op: s.op,
    s: s.strategy,
    n: String(s.n),
    d: String(s.difficulty),
    tick: s.tick ? '1' : '0',
    key: s.key ? '1' : '0',
    title: s.title,
    date: s.date,
    seed: String(s.seed),
  });
  return q.toString();
}

export function fromQuery(query: string, fallbackSeed: number): SheetSettings {
  const q = new URLSearchParams(query);
  const d = defaultSettings(fallbackSeed);
  const ids = SHEET_TYPES.map((x) => x.id);
  const types = (q.get('t') ?? '').split(',').filter((x): x is SheetType => ids.includes(x as SheetType));
  const op = q.get('op');
  const st = q.get('s');
  const n = Number(q.get('n'));
  const diff = Number(q.get('d'));
  const seed = Number(q.get('seed'));
  return {
    types: q.has('t') ? types : d.types,
    op: op === '+' || op === '-' || op === 'mix' ? op : d.op,
    strategy: st === 'H' || st === 'S' || st === 'mix' ? st : d.strategy,
    n: n >= 2 && n <= 16 ? Math.floor(n) : d.n,
    difficulty: diff === 1 || diff === 2 || diff === 3 ? diff : d.difficulty,
    tick: q.has('tick') ? q.get('tick') === '1' : d.tick,
    key: q.has('key') ? q.get('key') === '1' : d.key,
    title: q.get('title') ?? d.title,
    date: q.get('date') ?? d.date,
    seed: Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : d.seed,
  };
}

export interface ZuordnenSet {
  op: Op;
  /** Six lines, two per description, shuffled. */
  lines: Solution[];
  /** Order of the three descriptions (A, B, C). */
  variants: Variant[];
}

export function zuordnenSet(seed: number, op: Op | 'mix', difficulty: Difficulty): ZuordnenSet {
  const realOp: Op = op === '+' ? '+' : '-';
  const rng = makeRng(seed);
  const lines = (['ZE', 'NZ', 'H'] as Variant[]).flatMap((variant, i) =>
    generateSet(seed + 17 * (i + 1), 2, { op: realOp, strategy: 'mix', variant, difficulty: Math.max(2, difficulty) as Difficulty }),
  );
  return { op: realOp, lines: rng.shuffle(lines), variants: rng.shuffle(['ZE', 'NZ', 'H'] as Variant[]) };
}

/** Tasks of one worksheet section. Every section has its own seed offset. */
export function sectionTasks(type: Exclude<SheetType, 'zuordnen' | 'ergaenzen'>, s: SheetSettings): Solution[] {
  const offset = { lesen: 1, zeichnen: 2, rechenweg: 3, ze: 4 }[type] * 1000;
  if (type === 'ze') return distinctSet(s.seed + offset, s.n, (rng) => generateExtra(rng, s.op, s.difficulty), (sol) => sol.task);
  const opts: GenOptions = { op: s.op, strategy: s.strategy, difficulty: s.difficulty };
  return generateSet(s.seed + offset, s.n, opts);
}

export const ergaenzenTasks = (s: SheetSettings): Task[] =>
  distinctSet(s.seed + 6000, s.n, (rng) => generateErgaenzen(rng, s.difficulty), (task) => task);
