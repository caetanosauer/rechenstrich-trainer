import { makeRng, type Rng } from './rng';
import { ergaenzen, resultOf, solve } from './strategy';
import type { Op, Solution, Strategy, Task, Variant } from './types';

export type Difficulty = 1 | 2 | 3;

export interface GenOptions {
  op: Op | 'mix';
  strategy: Strategy | 'mix';
  /** Force one variant (overrides strategy). */
  variant?: Variant;
  difficulty: Difficulty;
}

const MAX_B: Record<Difficulty, number> = { 1: 29, 2: 49, 3: 89 };

/** True if the ones cross a ten (Zehnerübergang). */
export function crossesTen(t: Task): boolean {
  return t.op === '-' ? t.a % 10 < t.b % 10 : (t.a % 10) + (t.b % 10) > 10;
}

/** Generator rules for one variant; `ones` is the ones digit of the second number. */
export function isSuitable(t: Task, variant: Variant, difficulty: Difficulty): boolean {
  const { a, b } = t;
  const r = resultOf(t);
  const ones = b % 10;
  // No trivial tasks: no zeros in the ones, two-digit numbers, results stay in 0..100.
  if (a < 11 || a > 99 || b < 11 || b > MAX_B[difficulty]) return false;
  if (a % 10 === 0 || ones === 0) return false;
  if (r < 5 || r > 100) return false;
  if (t.op === '-' && a % 10 === ones) return false;
  if (!solve(t, variant)) return false;
  const cross = crossesTen(t);
  if (variant === 'H') {
    const allowed = difficulty === 1 ? [8, 9] : [7, 8, 9];
    return allowed.includes(ones) && cross;
  }
  if (variant === 'NZ') return cross;
  if (difficulty === 1) return !cross;
  if (difficulty === 3) return cross;
  return true;
}

const cache = new Map<string, Task[]>();

function candidates(op: Op, variant: Variant, difficulty: Difficulty, ones: number): Task[] {
  const key = `${op}${variant}${difficulty}${ones}`;
  let list = cache.get(key);
  if (!list) {
    list = [];
    for (let a = 11; a <= 99; a++) {
      for (let b = 10 + ones; b <= 89; b += 10) {
        const t: Task = { a, op, b };
        if (isSuitable(t, variant, difficulty)) list.push(t);
      }
    }
    cache.set(key, list);
  }
  return list;
}

function pickVariant(rng: Rng, opts: GenOptions): Variant {
  if (opts.variant) return opts.variant;
  const strategy = opts.strategy === 'mix' ? (rng.chance(0.5) ? 'H' : 'S') : opts.strategy;
  if (strategy === 'H') return 'H';
  // "To the next ten first" needs a Zehnerübergang, so not on the easiest level.
  return opts.difficulty > 1 && rng.chance(0.4) ? 'NZ' : 'ZE';
}

/** One task plus its solution. Subtraction is the default focus (60 % when mixed). */
export function generateTask(rng: Rng, opts: GenOptions): Solution {
  const variant = pickVariant(rng, opts);
  const op: Op = opts.op === 'mix' ? (rng.chance(0.6) ? '-' : '+') : opts.op;
  // H: second number ends in 8 or 9, sometimes 7. S: any ones, often 7-9 too, so the digit does not give H away.
  const r = rng.next();
  const ones =
    variant === 'H'
      ? opts.difficulty > 1 && r < 0.15 ? 7 : r < 0.55 ? 8 : 9
      : r < 0.4 ? rng.int(7, opts.difficulty > 1 ? 9 : 8) : rng.int(1, 6);
  let list = candidates(op, variant, opts.difficulty, ones);
  for (let o = 1; list.length === 0 && o <= 9; o++) list = candidates(op, variant, opts.difficulty, o);
  return solve(rng.pick(list), variant)!;
}

/** A task for comparing both ways: H fits well in about half of them, S in the others. Both are always possible. */
export function generateComparison(rng: Rng, op: Op | 'mix'): Task {
  const near = rng.chance(0.5);
  for (;;) {
    const { task } = generateTask(rng, { op, strategy: near ? 'H' : 'S', difficulty: 2 });
    if (near || (task.b % 10 <= 6 && solve(task, 'H'))) return task;
  }
}

const key = (t: Task) => `${t.a}${t.op}${t.b}`;

/** Tasks for "Zehner und Einer extra". Minus never crosses a ten (47 − 21), as in the workbook. */
export function generateExtra(rng: Rng, op: Op | 'mix', difficulty: Difficulty): Solution {
  const realOp: Op = op === 'mix' ? (rng.chance(0.6) ? '-' : '+') : op;
  if (realOp === '+') return generateTask(rng, { op: '+', strategy: 'S', variant: 'ZE', difficulty });
  const tb = rng.int(1, Math.floor(MAX_B[difficulty] / 10));
  const ta = rng.int(tb + 1, 9);
  const eb = rng.int(1, 8);
  const ea = rng.int(eb + 1, 9);
  return solve({ a: ta * 10 + ea, op: '-', b: tb * 10 + eb }, 'ZE')!;
}

const MAX_DIFF: Record<Difficulty, number> = { 1: 5, 2: 9, 3: 12 };

/** Minus tasks with two numbers close together (61 − 59), mostly across a ten. */
export function generateErgaenzen(rng: Rng, difficulty: Difficulty): Task {
  const cross = rng.chance(0.7);
  for (;;) {
    const b = rng.int(11, 97);
    const task: Task = { a: b + rng.int(1, MAX_DIFF[difficulty]), op: '-', b };
    if (task.a < 100 && b % 10 !== 0 && ergaenzen(task).length === (cross ? 2 : 1)) return task;
  }
}

/** A reproducible set of distinct tasks: same seed and options give the same set. */
export const generateSet = (seed: number, n: number, opts: GenOptions): Solution[] =>
  distinctSet(seed, n, (rng) => generateTask(rng, opts), (sol) => sol.task);

export function distinctSet<T>(seed: number, n: number, make: (rng: Rng) => T, taskOf: (x: T) => Task): T[] {
  const rng = makeRng(seed);
  const seen = new Set<string>();
  const out: T[] = [];
  for (let guard = 0; out.length < n && guard < n * 50; guard++) {
    const x = make(rng);
    if (seen.has(key(taskOf(x)))) continue;
    seen.add(key(taskOf(x)));
    out.push(x);
  }
  return out;
}

/** A different task of the same kind, for the scaffolded retry after a mistake. */
export function similarTask(rng: Rng, sol: Solution, difficulty: Difficulty): Solution {
  const opts: GenOptions = { op: sol.task.op, strategy: sol.strategy, variant: sol.variant, difficulty };
  for (let i = 0; i < 20; i++) {
    const next = generateTask(rng, opts);
    if (key(next.task) !== key(sol.task)) return next;
  }
  return generateTask(rng, opts);
}
