import { describe, expect, it } from 'vitest';
import {
  checkErgaenzen,
  checkFertig,
  checkLandung,
  checkLesen,
  checkRechenweg,
  checkSprungrichtung,
  checkZehnerEiner,
  diagnoseErgebnis,
  zehnerEinerSolution,
  type StepLine,
} from './check';
import { emptyProgress, mistakeStat, pickFocus, recordAttempt } from './progress';
import { makeRng } from './rng';
import { solve } from './strategy';
import type { Op, Task } from './types';

const t = (a: number, op: Op, b: number): Task => ({ a, op, b });
const line = (a: number, op: Op, b: number, r: number): StepLine => ({ a, op, b, r });
const mistakes = (r: { findings: { mistake: string }[] }) => r.findings.map((f) => f.mistake);

describe('Lesen: Welche Aufgabe wurde gerechnet?', () => {
  const h5627 = solve(t(56, '-', 27), 'H')!;

  it('accepts the right equation and strategy', () => {
    expect(checkLesen(h5627, { a: 56, op: '-', b: 27, result: 29, strategy: 'H' }).correct).toBe(true);
  });

  it('mistake 1: only the helper step read (56 − 30 = 26, 75 − 50 = 25)', () => {
    const r = checkLesen(h5627, { a: 56, op: '-', b: 30, result: 26, strategy: 'H' });
    expect(mistakes(r)).toEqual(['korrektur_vergessen', 'korrektur_vergessen']);
    expect(r.findings[1].message).toContain('Du bist bei 26 stehen geblieben');
    expect(r.findings[1].flashJump).toBe(1);

    const r2 = checkLesen(solve(t(75, '-', 48), 'H')!, { a: 75, op: '-', b: 50, result: 25, strategy: 'H' });
    expect(mistakes(r2)).toContain('korrektur_vergessen');
  });

  it('mistake 3: backward jump added instead of subtracted (57 +20 −2)', () => {
    const sol = solve(t(57, '+', 18), 'H')!;
    const r = checkLesen(sol, { a: 57, op: '+', b: 22, result: 75, strategy: 'H' });
    expect(mistakes(r)).toEqual(['richtung_gelesen']);
    expect(r.findings[0].message).toContain('20 − 2 = 18');
  });

  it('mistake 3: plus and minus mixed up', () => {
    const r = checkLesen(h5627, { a: 56, op: '+', b: 27, result: 29, strategy: 'H' });
    expect(mistakes(r)).toEqual(['richtung_gelesen']);
  });

  it('mistake 5: H ticked for a stepwise line with the small jump first (44 − 16)', () => {
    const sol = solve(t(44, '-', 16), 'NZ')!;
    const r = checkLesen(sol, { a: 44, op: '-', b: 16, result: 28, strategy: 'H' });
    expect(mistakes(r)).toEqual(['hs_verwechselt']);
    expect(r.findings[0].message).toContain('schrittweise (S)');
  });

  it('mistake 5: S ticked for a helper line (54 − 18)', () => {
    const sol = solve(t(54, '-', 18), 'H')!;
    const r = checkLesen(sol, { a: 54, op: '-', b: 18, result: 36, strategy: 'S' });
    expect(mistakes(r)).toEqual(['hs_verwechselt']);
    expect(r.findings[0].message).toContain('Hilfsaufgabe (H)');
  });

  it('mistake 6: one of two jumps ignored (58 +2 +26 read as 58 + 26)', () => {
    const sol = solve(t(58, '+', 28), 'NZ')!;
    const r = checkLesen(sol, { a: 58, op: '+', b: 26, result: 86, strategy: 'S' });
    expect(mistakes(r)).toEqual(['sprung_ignoriert']);
    expect(r.findings[0].flashJump).toBe(0);
  });
});

describe('Rechenweg: two step lines', () => {
  it('accepts every correct path and names the strategy', () => {
    const h = checkRechenweg(t(48, '-', 29), [line(48, '-', 30, 18), line(18, '+', 1, 19)]);
    expect(h.correct).toBe(true);
    expect(h.strategy).toBe('H');
    expect(checkRechenweg(t(72, '-', 27), [line(72, '-', 20, 52), line(52, '-', 7, 45)]).strategy).toBe('S');
    expect(checkRechenweg(t(72, '-', 27), [line(72, '-', 2, 70), line(70, '-', 25, 45)]).strategy).toBe('S');
    expect(checkRechenweg(t(44, '-', 16), [line(44, '-', 4, 40), line(40, '-', 12, 28)]).correct).toBe(true);
    expect(checkRechenweg(t(35, '+', 29), [line(35, '+', 30, 65), line(65, '-', 1, 64)]).strategy).toBe('H');
  });

  it('mistake 1: only the helper step written (56 − 30 = 26, 75 − 50 = 25)', () => {
    const r = checkRechenweg(t(56, '-', 27), [line(56, '-', 30, 26), {}]);
    expect(mistakes(r)).toEqual(['korrektur_vergessen']);
    expect(r.findings[0].message).toContain('Du bist bei 26 stehen geblieben');
    expect(r.findings[0].message).toContain('3 zu viel');

    const r2 = checkRechenweg(t(75, '-', 48), [line(75, '-', 50, 25), { a: 25 }]);
    expect(mistakes(r2)).toEqual(['korrektur_vergessen']);
  });

  it('mistake 2: wrong size of the correction (37 + 30 − 1, 59 + 30 − 1)', () => {
    const r = checkRechenweg(t(37, '+', 28), [line(37, '+', 30, 67), line(67, '-', 1, 66)]);
    expect(mistakes(r)).toEqual(['korrektur_falsch']);
    expect(r.findings[0].message).toContain('Von 28 bis 30 sind es 2, nicht 1');

    const r2 = checkRechenweg(t(59, '+', 24), [line(59, '+', 30, 89), line(89, '-', 1, 88)]);
    expect(mistakes(r2)).toEqual(['korrektur_falsch']);
    expect(r2.findings[0].message).toContain('Von 24 bis 30 sind es 6, nicht 1');
  });

  it('mistake 2: wrong direction of the correction (48 − 30 − 1)', () => {
    const r = checkRechenweg(t(48, '-', 29), [line(48, '-', 30, 18), line(18, '-', 1, 17)]);
    expect(mistakes(r)).toEqual(['korrektur_falsch']);
    expect(r.findings[0].message).toContain('plus 1');
  });

  it('finds plain calculation errors and a broken chain', () => {
    expect(mistakes(checkRechenweg(t(72, '-', 27), [line(72, '-', 20, 42), {}]))).toEqual(['sonstiges']);
    const r = checkRechenweg(t(72, '-', 27), [line(72, '-', 20, 52), line(50, '-', 7, 43)]);
    expect(r.findings[0].field).toBe('l2a');
  });
});

describe('Zeichnen: checks at every step', () => {
  it('mistake 4: first jump of a minus task must go left', () => {
    expect(checkSprungrichtung(t(72, '-', 27), 72, -1, 0)).toBeNull();
    expect(checkSprungrichtung(t(72, '-', 27), 72, 1, 0)?.mistake).toBe('reihenfolge');
    expect(checkSprungrichtung(t(37, '+', 28), 37, -1, 0)?.mistake).toBe('reihenfolge');
  });

  it('mistake 4: a smaller number cannot stand right of a bigger one (45 and 52)', () => {
    expect(checkLandung(52, -7, 45)).toBeNull();
    const f = checkLandung(52, -7, 59)!;
    expect(f.mistake).toBe('reihenfolge');
    expect(f.message).toContain('59 ist größer als 52');
    expect(checkLandung(45, 7, 38)?.mistake).toBe('reihenfolge');
    expect(checkLandung(52, -7, 44)?.mistake).toBe('sonstiges');
  });

  it('mistake 2: after jumping too far the correction goes the other way', () => {
    expect(checkSprungrichtung(t(56, '-', 27), 26, 1, 1)).toBeNull();
    expect(checkSprungrichtung(t(56, '-', 27), 26, -1, 1)?.mistake).toBe('korrektur_falsch');
    expect(checkSprungrichtung(t(72, '-', 27), 52, -1, 1)).toBeNull();
    expect(checkSprungrichtung(t(72, '-', 27), 52, 1, 1)?.mistake).toBe('reihenfolge');
  });

  it('mistake 1: "Fertig" after the helper jump only', () => {
    const f = checkFertig(t(56, '-', 27), [{ delta: -30 }])!;
    expect(f.mistake).toBe('korrektur_vergessen');
    expect(f.message).toContain('Du bist bei 26 stehen geblieben');
    expect(checkFertig(t(56, '-', 27), [{ delta: -30 }, { delta: 3 }])).toBeNull();
    expect(checkFertig(t(54, '-', 18), [{ delta: -10 }, { delta: -8 }])).toBeNull();
  });

  it('mistake 2: "Fertig" with a wrong correction (37 + 30 − 1)', () => {
    expect(checkFertig(t(37, '+', 28), [{ delta: 30 }, { delta: -1 }])?.mistake).toBe('korrektur_falsch');
    expect(checkFertig(t(37, '+', 28), [{ delta: 30 }, { delta: -4 }])?.mistake).toBe('korrektur_falsch');
    expect(checkFertig(t(72, '-', 27), [{ delta: -20 }])?.mistake).toBe('sonstiges');
  });
});

describe('diagnoseErgebnis', () => {
  it('returns null for the right result', () => {
    expect(diagnoseErgebnis(t(56, '-', 27), 29)).toBeNull();
  });
  it('mistake 1: stopped at the helper result', () => {
    expect(diagnoseErgebnis(t(56, '-', 27), 26)?.mistake).toBe('korrektur_vergessen');
    expect(diagnoseErgebnis(t(75, '-', 48), 25)?.mistake).toBe('korrektur_vergessen');
    expect(diagnoseErgebnis(t(48, '-', 29), 18)?.mistake).toBe('korrektur_vergessen');
  });
  it('mistake 2: correction in the wrong direction or of the wrong size', () => {
    expect(diagnoseErgebnis(t(56, '-', 27), 23)?.mistake).toBe('korrektur_falsch');
    const f = diagnoseErgebnis(t(37, '+', 28), 66)!;
    expect(f.mistake).toBe('korrektur_falsch');
    expect(f.message).toContain('Von 28 bis 30 sind es 2, nicht 1');
    expect(diagnoseErgebnis(t(59, '+', 24), 88, true)?.message).toContain('Von 24 bis 30 sind es 6');
  });
  it('finds a forgotten ones step and other errors', () => {
    expect(diagnoseErgebnis(t(72, '-', 27), 52)?.mistake).toBe('sprung_ignoriert');
    expect(diagnoseErgebnis(t(44, '-', 16), 31)?.mistake).toBe('sonstiges');
  });
});

describe('Zehner und Einer extra', () => {
  it('checks 47 + 16 → 40 + 10, 7 + 6, 50 + 13', () => {
    const task = t(47, '+', 16);
    const right = zehnerEinerSolution(task);
    expect(right).toMatchObject({ za: 40, zb: 10, zr: 50, ea: 7, eb: 6, er: 13, sr: 63 });
    expect(checkZehnerEiner(task, right).correct).toBe(true);
    expect(checkZehnerEiner(task, { ...right, sr: 53 }).findings[0].field).toBe('sr');
    expect(checkZehnerEiner(task, { ...right, za: 4 }).findings[0].field).toBe('za');
  });
});

describe('Zehner und Einer extra, minus', () => {
  it('checks 47 − 21 → 40 − 20, 7 − 1, 20 + 6', () => {
    const task = t(47, '-', 21);
    const right = zehnerEinerSolution(task);
    expect(right).toEqual({ za: 40, zb: 20, zr: 20, ea: 7, eb: 1, er: 6, sa: 20, sb: 6, sr: 26 });
    expect(checkZehnerEiner(task, right).correct).toBe(true);
    expect(checkZehnerEiner(task, { ...right, sr: 14 }).findings[0].message).toContain('plus: 20 + 6');
    expect(checkZehnerEiner(task, { ...right, zr: 60 }).findings[0].message).toContain('40 − 20');
  });
});

describe('Ergänzen', () => {
  it('accepts the workbook tasks', () => {
    for (const [a, b, r] of [[36, 35, 1], [73, 71, 2], [61, 59, 2], [42, 37, 5]]) {
      expect(checkErgaenzen(t(a, '-', b), { result: r }).correct).toBe(true);
    }
  });
  it('diagnoses typical mistakes', () => {
    const say = (result: number) => checkErgaenzen(t(42, '-', 37), { result }).findings[0];
    expect(say(42).message).toContain('steht schon in der Aufgabe');
    expect(say(3)).toMatchObject({ mistake: 'sprung_ignoriert', flashJump: 1 });
    expect(say(6).message).toContain('zählst du nicht mit');
    expect(say(15).message).toContain('nur ein kleines Stück');
  });
  it('flags the first wrong or missing step', () => {
    const r = checkErgaenzen(t(42, '-', 37), { steps: [3, undefined], result: 5 });
    expect(r.findings[0]).toMatchObject({ field: 'j1', flashJump: 1 });
  });
});

describe('progress and adaptivity', () => {
  const attempt = (ok: boolean) => ({
    mode: 'lesen' as const,
    ok,
    mistakes: ok ? [] : ['korrektur_vergessen' as const],
    tags: ['korrektur_vergessen' as const, 'hs_verwechselt' as const],
  });

  it('moves up after three right answers in a row and down after a mistake', () => {
    let p = emptyProgress();
    for (let i = 0; i < 3; i++) p = recordAttempt(p, attempt(true));
    expect(p.level.lesen).toBe(1);
    p = recordAttempt(p, attempt(false));
    expect(p.level.lesen).toBe(0);
    expect(p.streak.lesen).toBe(0);
  });

  it('tracks accuracy per mistake type', () => {
    let p = emptyProgress();
    p = recordAttempt(p, attempt(false));
    p = recordAttempt(p, attempt(true));
    expect(mistakeStat(p.attempts, 'korrektur_vergessen')).toMatchObject({ total: 2, errors: 1, accuracy: 0.5 });
    expect(mistakeStat(p.attempts, 'hs_verwechselt').accuracy).toBe(1);
  });

  it('serves the weakest area more often', () => {
    let p = emptyProgress();
    for (let i = 0; i < 6; i++) p = recordAttempt(p, attempt(false));
    const rng = makeRng(1);
    let weak = 0;
    for (let i = 0; i < 400; i++) {
      if (pickFocus(rng, p.attempts, ['korrektur_vergessen', 'hs_verwechselt']) === 'korrektur_vergessen') weak++;
    }
    expect(weak).toBeGreaterThan(280);
  });
});
