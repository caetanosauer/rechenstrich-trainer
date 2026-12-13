import { describe, expect, it } from 'vitest';
import { crossesTen, generateComparison, generateErgaenzen, generateExtra, generateSet, generateTask, isSuitable, similarTask, type GenOptions } from './generator';
import { makeRng } from './rng';
import { beschreibung, classifyJumps, ergaenzen, fmtTotal, idee, preferredVariant, solve, sprechsatz } from './strategy';
import type { Op, Task } from './types';

const t = (a: number, op: Op, b: number): Task => ({ a, op, b });
const deltas = (task: Task, v: 'ZE' | 'NZ' | 'H') => solve(task, v)!.jumps.map((j) => [j.delta, j.to]);

describe('solve', () => {
  it('schrittweise: erst Zehner, dann Einer (63 − 24)', () => {
    expect(deltas(t(63, '-', 24), 'ZE')).toEqual([[-20, 43], [-4, 39]]);
  });
  it('schrittweise: zuerst zum Nachbarzehner (71 − 26, 44 − 16, 58 + 28)', () => {
    expect(deltas(t(71, '-', 26), 'NZ')).toEqual([[-1, 70], [-25, 45]]);
    expect(deltas(t(44, '-', 16), 'NZ')).toEqual([[-4, 40], [-12, 28]]);
    expect(deltas(t(58, '+', 28), 'NZ')).toEqual([[2, 60], [26, 86]]);
  });
  it('Hilfsaufgabe: too far, then correct back (56 − 27, 35 + 29)', () => {
    expect(deltas(t(56, '-', 27), 'H')).toEqual([[-30, 26], [3, 29]]);
    expect(deltas(t(35, '+', 29), 'H')).toEqual([[30, 65], [-1, 64]]);
  });
  it('solves the homework examples with H', () => {
    const cases: [Task, number][] = [
      [t(75, '-', 48), 27],
      [t(48, '-', 29), 19],
      [t(37, '+', 28), 65],
      [t(57, '+', 18), 75],
      [t(54, '-', 18), 36],
      [t(72, '-', 27), 45],
    ];
    for (const [task, result] of cases) {
      const sol = solve(task, 'H')!;
      expect(sol.result).toBe(result);
      expect(sol.strategy).toBe('H');
      expect(classifyJumps(sol.jumps)).toBe('H');
    }
  });
  it('rejects strategies that do not fit', () => {
    expect(solve(t(85, '+', 19), 'H')).toBeNull(); // 85 + 20 leaves the hundred
    expect(solve(t(50, '-', 26), 'NZ')).toBeNull(); // already on a round ten
    expect(solve(t(45, '-', 30), 'ZE')).toBeNull(); // no ones to split off
  });
  it('classifies only-backward jumps as S, even if the small jump comes first', () => {
    expect(classifyJumps(solve(t(72, '-', 27), 'NZ')!.jumps)).toBe('S');
    expect(classifyJumps(solve(t(72, '-', 27), 'ZE')!.jumps)).toBe('S');
  });
  it('prefers H when the second number ends in 7, 8 or 9', () => {
    expect(preferredVariant(t(56, '-', 27))).toBe('H');
    expect(preferredVariant(t(59, '+', 24))).toBe('ZE');
  });
});

describe('wording', () => {
  it('shows all jumps together as one number', () => {
    expect(fmtTotal([-30, 3])).toBe('−27');
    expect(fmtTotal([2, 26])).toBe('+28');
  });

  it('explains H with the numbers and direction of the task', () => {
    expect(idee('H', { a: 52, op: '-', b: 27 })).toContain('wieder ein Stück vor. 27 ist fast 30. Minus 30 ist leichter, aber das sind 3 zu viel.');
    expect(idee('H', { a: 34, op: '+', b: 28 })).toContain('wieder ein Stück zurück. 28 ist fast 30. Plus 30');
  });

  it('explains that going to the next ten first is also stepwise', () => {
    expect(idee('NZ', { a: 52, op: '-', b: 27 })).toContain('Auch das ist schrittweise: Alle Sprünge gehen zurück.');
    expect(idee('NZ', { a: 58, op: '+', b: 28 })).toContain('Alle Sprünge gehen vor.');
  });

  it('uses the singular for a correction of 1', () => {
    expect(idee('H', { a: 96, op: '-', b: 29 })).toContain('aber das ist 1 zu viel.');
  });

  it('does not call a far number "fast" a round ten', () => {
    expect(idee('H', { a: 52, op: '-', b: 23 })).not.toContain('fast');
  });

  it('builds the sentence frame for saying it aloud', () => {
    expect(sprechsatz(solve(t(56, '-', 27), 'H')!).join(' ')).toBe(
      'Minus 30 ist 26. Ich habe 3 zu viel weggenommen, also plus 3 ist 29.',
    );
    expect(sprechsatz(solve(t(35, '+', 29), 'H')!).join(' ')).toBe(
      'Plus 30 ist 65. Ich habe 1 zu viel dazugetan, also minus 1 ist 64.',
    );
  });
  it('uses the description sentences of the workbook', () => {
    expect(beschreibung('ZE', '-')).toBe('Ich rechne schrittweise. Erst die Zehner zurück, dann noch die Einer.');
    expect(beschreibung('NZ', '-')).toBe('Ich rechne schrittweise. Zuerst zum Nachbarzehner, dann den Rest zurück.');
    expect(beschreibung('H', '-')).toBe(
      'Ich rechne mit einer Hilfsaufgabe. Dann rechne ich die Einer wieder vor, die ich zu viel zurückgegangen bin.',
    );
  });
});

describe('generator', () => {
  const all: GenOptions[] = [];
  for (const op of ['-', '+', 'mix'] as const)
    for (const strategy of ['H', 'S', 'mix'] as const)
      for (const difficulty of [1, 2, 3] as const) all.push({ op, strategy, difficulty });

  it('is deterministic for a seed', () => {
    for (const opts of all) {
      expect(generateSet(1234, 12, opts)).toEqual(generateSet(1234, 12, opts));
    }
    const opts: GenOptions = { op: '-', strategy: 'mix', difficulty: 2 };
    expect(generateSet(1, 12, opts)).not.toEqual(generateSet(2, 12, opts));
  });

  it('keeps all numbers between 0 and 100 and avoids trivial tasks', () => {
    for (const opts of all) {
      for (const sol of generateSet(77, 20, opts)) {
        const { a, b } = sol.task;
        const numbers = [a, b, sol.result, ...sol.jumps.map((j) => j.to)];
        for (const n of numbers) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(100);
        }
        expect(a % 10).not.toBe(0);
        expect(b % 10).not.toBe(0);
        expect(b).toBeGreaterThanOrEqual(11);
        if (opts.op !== 'mix') expect(sol.task.op).toBe(opts.op);
      }
    }
  });

  it('returns distinct tasks', () => {
    const set = generateSet(5, 12, { op: '-', strategy: 'H', difficulty: 2 });
    expect(set).toHaveLength(12);
    expect(new Set(set.map((s) => `${s.task.a}-${s.task.b}`)).size).toBe(12);
  });

  it('H tasks: second number ends in 7, 8 or 9, correction is 1 to 3', () => {
    for (const sol of generateSet(9, 30, { op: 'mix', strategy: 'H', difficulty: 3 })) {
      expect([7, 8, 9]).toContain(sol.task.b % 10);
      expect(sol.jumps).toHaveLength(2);
      expect(Math.abs(sol.jumps[0].delta) % 10).toBe(0);
      expect(Math.abs(sol.jumps[1].delta)).toBeLessThanOrEqual(3);
      expect(Math.sign(sol.jumps[0].delta)).toBe(-Math.sign(sol.jumps[1].delta));
    }
  });

  it('S tasks: all jumps in one direction, with low and high ones', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const rng = makeRng(11);
      const set = Array.from({ length: 500 }, () => generateTask(rng, { op: 'mix', strategy: 'S', difficulty }));
      for (const sol of set) expect(classifyJumps(sol.jumps)).toBe('S');
      const high = set.filter((s) => s.task.b % 10 >= 7).length;
      expect(high).toBeGreaterThan(150);
      expect(high).toBeLessThan(250);
    }
  });

  it('comparison tasks: both ways possible, each one the better fit in a good share', () => {
    for (const op of ['-', '+', 'mix'] as const) {
      const rng = makeRng(21);
      const tasks = Array.from({ length: 200 }, () => generateComparison(rng, op));
      for (const task of tasks) {
        expect(solve(task, 'H')).not.toBeNull();
        expect(solve(task, 'ZE')).not.toBeNull();
      }
      const near = tasks.filter((x) => x.b % 10 >= 7).length;
      expect(near).toBeGreaterThan(70);
      expect(near).toBeLessThan(130);
    }
  });

  it('includes "to the next round ten first" variants that land on a ten', () => {
    const set = generateSet(3, 30, { op: '-', strategy: 'S', difficulty: 2 });
    expect(set.some((s) => s.variant === 'NZ')).toBe(true);
    expect(set.some((s) => s.variant === 'ZE')).toBe(true);
    for (const sol of generateSet(3, 20, { op: 'mix', strategy: 'S', variant: 'NZ', difficulty: 2 })) {
      expect(sol.jumps[0].to % 10).toBe(0);
    }
  });

  it('easy S tasks have no Zehnerübergang', () => {
    for (const sol of generateSet(8, 20, { op: 'mix', strategy: 'S', difficulty: 1 })) {
      expect(crossesTen(sol.task)).toBe(false);
    }
  });

  it('accepts the real homework tasks', () => {
    for (const task of [t(56, '-', 27), t(75, '-', 48), t(48, '-', 29), t(54, '-', 18), t(72, '-', 27)]) {
      expect(isSuitable(task, 'H', 2)).toBe(true);
    }
    expect(isSuitable(t(37, '+', 28), 'H', 2)).toBe(true);
    expect(isSuitable(t(57, '+', 18), 'H', 2)).toBe(true);
    expect(isSuitable(t(44, '-', 16), 'NZ', 2)).toBe(true);
    expect(isSuitable(t(59, '+', 24), 'ZE', 2)).toBe(true);
    expect(isSuitable(t(59, '+', 24), 'H', 2)).toBe(false);
  });

  it('Zehner und Einer extra: minus never crosses a ten', () => {
    for (const difficulty of [1, 2, 3] as const) {
      const rng = makeRng(13);
      for (let i = 0; i < 500; i++) {
        const { task, result } = generateExtra(rng, '-', difficulty);
        expect(task.op).toBe('-');
        expect(task.a % 10).toBeGreaterThan(task.b % 10);
        expect(result).toBeGreaterThan(10);
      }
    }
  });

  it('Ergänzen: close numbers, up to the next ten and on to the bigger number', () => {
    expect(ergaenzen(t(42, '-', 37)).map((j) => j.delta)).toEqual([3, 2]);
    expect(ergaenzen(t(40, '-', 37)).map((j) => j.delta)).toEqual([3]);
    expect(ergaenzen(t(73, '-', 71)).map((j) => j.delta)).toEqual([2]);
    for (const difficulty of [1, 2, 3] as const) {
      const rng = makeRng(17);
      for (let i = 0; i < 500; i++) {
        const { a, b } = generateErgaenzen(rng, difficulty);
        expect(a - b).toBeGreaterThanOrEqual(1);
        expect(a - b).toBeLessThanOrEqual([5, 9, 12][difficulty - 1]);
        expect(a).toBeLessThan(100);
      }
    }
  });

  it('gives a similar but different task for the retry', () => {
    const sol = solve(t(56, '-', 27), 'H')!;
    const next = similarTask(makeRng(4), sol, 2);
    expect(next.variant).toBe('H');
    expect(next.task.op).toBe('-');
    expect(next.task).not.toEqual(sol.task);
  });
});
