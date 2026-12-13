import { describe, expect, it } from 'vitest';
import { allowed, jumpSizes, landingOptions, lilyPads, pondState, starsFor } from './frosch';
import { generateSet } from './generator';
import { makeRng } from './rng';
import type { Task } from './types';

const plus: Task = { a: 47, op: '+', b: 28 };
const minus: Task = { a: 52, op: '-', b: 27 };

describe('jumpSizes', () => {
  it('offers tens up to the round number of the Hilfsaufgabe', () => {
    expect(jumpSizes(plus).tens).toEqual([10, 20, 30]);
    expect(jumpSizes({ a: 23, op: '+', b: 41 }).tens).toEqual([10, 20, 30, 40, 50]);
  });

  it('lets every generated task be solved with the book ways', () => {
    for (const sol of generateSet(7, 60, { op: 'mix', strategy: 'mix', difficulty: 3 })) {
      if (sol.variant === 'NZ') continue; // the rest after the ten can be any size
      const { tens, ones } = jumpSizes(sol.task);
      let at = sol.task.a;
      for (const j of sol.jumps) {
        expect([...tens, ...ones]).toContain(Math.abs(j.delta));
        expect(allowed(sol.task, at, j.delta)).toBe(true);
        at = j.to;
      }
    }
  });
});

describe('allowed', () => {
  it('keeps the frog on the side of the fly', () => {
    expect(allowed(plus, 47, -3)).toBe(false);
    expect(allowed(plus, 77, -2)).toBe(true);
    expect(allowed(plus, 77, -30)).toBe(false);
    expect(allowed(minus, 52, 5)).toBe(false);
    expect(allowed(minus, 22, 3)).toBe(true);
  });

  it('keeps the frog within 0..100', () => {
    expect(allowed({ a: 85, op: '+', b: 12 }, 85, 20)).toBe(false);
    expect(allowed({ a: 85, op: '+', b: 12 }, 85, 15)).toBe(true);
    expect(allowed({ a: 23, op: '-', b: 18 }, 23, -30)).toBe(false);
  });
});

describe('starsFor', () => {
  it('gives three stars for two jumps, stepwise or with a Hilfsaufgabe', () => {
    expect(starsFor(47, [20, 8])).toBe(3);
    expect(starsFor(47, [30, -2])).toBe(3);
  });

  it('does not count one stop on a ten', () => {
    expect(lilyPads(47, [3, 20, 5])).toEqual([50, 70]);
    expect(starsFor(47, [3, 20, 5])).toBe(3);
    expect(starsFor(52, [-2, -20, -5])).toBe(3);
  });

  it('gives fewer stars for many small jumps', () => {
    expect(starsFor(47, [10, 10, 8])).toBe(2);
    expect(starsFor(47, [3, 10, 10, 5])).toBe(2);
    expect(starsFor(47, [10, 10, 4, 4])).toBe(1);
  });

  it('does not give a free jump for a result on a ten', () => {
    expect(lilyPads(47, [10, 10, 3])).toEqual([70]);
    expect(starsFor(47, [10, 10, 3])).toBe(2);
  });
});

describe('pondState', () => {
  it('turns every ten stars into an animal', () => {
    expect(pondState(0)).toEqual({ animals: 0, rest: 0 });
    expect(pondState(9)).toEqual({ animals: 0, rest: 9 });
    expect(pondState(23)).toEqual({ animals: 2, rest: 3 });
  });
});

describe('landingOptions', () => {
  it('offers the right number and three distinct wrong ones within 0..100', () => {
    const rng = makeRng(1);
    for (let from = 0; from <= 100; from++) {
      for (const size of [1, 2, 5, 7, 9, 10, 20, 30, 50]) {
        for (const delta of [size, -size]) {
          if (from + delta < 0 || from + delta > 100) continue;
          const opts = landingOptions(rng, from, delta);
          expect(opts).toHaveLength(4);
          expect(new Set(opts).size).toBe(4);
          expect(opts.filter((n) => n === from + delta)).toHaveLength(1);
          for (const n of opts) expect(n >= 0 && n <= 100).toBe(true);
        }
      }
    }
  });

  it('includes the slip when crossing a ten', () => {
    for (let seed = 1; seed < 30; seed++) {
      expect(landingOptions(makeRng(seed), 52, -7)).toContain(55);
      expect(landingOptions(makeRng(seed), 47, 8)).toContain(45);
    }
  });

  it('takes the other wrong numbers from typical mistakes', () => {
    const typical = [52 + 7, 45 + 10, 45 - 10, 45 + 1, 45 - 1];
    for (let seed = 1; seed < 30; seed++) {
      const wrong = landingOptions(makeRng(seed), 52, -7).filter((n) => n !== 45 && n !== 55);
      for (const n of wrong) expect(typical).toContain(n);
    }
  });

  it('does not always put the right number in the same place', () => {
    const places = new Set<number>();
    for (let seed = 1; seed < 40; seed++) places.add(landingOptions(makeRng(seed), 64, -30).indexOf(34));
    expect(places.size).toBe(4);
  });
});
