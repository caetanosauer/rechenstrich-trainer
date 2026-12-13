import { helperParts, sign } from './strategy';
import type { Rng } from './rng';
import type { Task } from './types';

/** After this many jumps without reaching the fly the frog is tired. */
export const MAX_JUMPS = 6;
export const STARS_PER_ANIMAL = 10;

/** Jump sizes on offer: tens up to the round number of the Hilfsaufgabe, and all ones. */
export function jumpSizes(task: Task): { tens: number[]; ones: number[] } {
  const { round } = helperParts(task);
  const tens: number[] = [];
  for (let n = 10; n <= round; n += 10) tens.push(n);
  return { tens, ones: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
}

/** The frog stays within 0..100 and on the fly's side of the start number. */
export function allowed(task: Task, at: number, delta: number): boolean {
  const to = at + delta;
  return to >= 0 && to <= 100 && (to - task.a) * sign(task.op) > 0;
}

/** Tens the frog landed on: these are the lily pads. */
export function lilyPads(start: number, jumps: number[]): number[] {
  const pads: number[] = [];
  let at = start;
  for (const delta of jumps) {
    at += delta;
    if (at % 10 === 0 && !pads.includes(at)) pads.push(at);
  }
  return pads;
}

/** Fewer jumps, more stars. One stop on a lily pad on the way is free, so "erst zum Zehner" is not punished. */
export function starsFor(start: number, jumps: number[]): 1 | 2 | 3 {
  const n = jumps.length - (lilyPads(start, jumps.slice(0, -1)).length > 0 ? 1 : 0);
  return n <= 2 ? 3 : n === 3 ? 2 : 1;
}

/** Animals in the pond and stars collected towards the next one. */
export function pondState(stars: number) {
  return { animals: Math.floor(stars / STARS_PER_ANIMAL), rest: stars % STARS_PER_ANIMAL };
}

/**
 * Four landing numbers to choose from, shuffled: the right one and three typical mistakes
 * (wrong direction, off by ten, off by one, a slip when crossing a ten such as 52 − 7 → 55).
 */
export function landingOptions(rng: Rng, from: number, delta: number): number[] {
  const right = from + delta;
  const size = Math.abs(delta);
  const ok = (n: number, list: number[]) => n >= 0 && n <= 100 && n !== right && !list.includes(n);
  // Crossing a ten with a small jump: the tens stay, the ones are subtracted the wrong way round or the carry is lost.
  const slip = size < 10 && Math.floor(from / 10) !== Math.floor(right / 10) ? Math.floor(from / 10) * 10 + (delta < 0 ? size - (from % 10) : (from % 10) + size - 10) : -1;
  const typical = rng.shuffle([from - delta, right + 10, right - 10, right + 1, right - 1]);
  const wrong: number[] = [];
  for (const n of [slip, ...typical, right + 2, right - 2, right + 20, right - 20, right + 11, right - 11]) {
    if (wrong.length < 3 && ok(n, wrong)) wrong.push(n);
  }
  for (let d = 3; wrong.length < 3; d++) for (const n of [right + d, right - d]) if (wrong.length < 3 && ok(n, wrong)) wrong.push(n);
  return rng.shuffle([right, ...wrong]);
}
