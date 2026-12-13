import type { Jump, Op, Solution, Strategy, Task, Variant } from './types';

export const sign = (op: Op): 1 | -1 => (op === '+' ? 1 : -1);
export const resultOf = (t: Task) => t.a + sign(t.op) * t.b;
export const opSymbol = (op: Op) => (op === '+' ? '+' : '−');
export const fmtTask = (t: Task) => `${t.a} ${opSymbol(t.op)} ${t.b}`;
export const fmtDelta = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d)}`;

/** All jumps joined into the one "real" jump, e.g. "−27". No equation: she does not know negative numbers yet. */
export const fmtTotal = (deltas: number[]) => fmtDelta(deltas.reduce((a, b) => a + b, 0));

/** German wording that depends on the operation. */
export function words(op: Op) {
  return op === '-'
    ? { hin: 'zurück', her: 'vor', getan: 'weggenommen', rechne: 'minus', gegen: 'plus', Aufgabe: 'Minusaufgabe' }
    : { hin: 'vor', her: 'zurück', getan: 'dazugetan', rechne: 'plus', gegen: 'minus', Aufgabe: 'Plusaufgabe' };
}

function chain(start: number, deltas: number[]): Jump[] {
  const jumps: Jump[] = [];
  let at = start;
  for (const delta of deltas) {
    jumps.push({ from: at, to: at + delta, delta });
    at += delta;
  }
  return jumps;
}

/** Any jump against the direction of another one means: too far, then corrected = H. */
export function classifyJumps(jumps: { delta: number }[]): Strategy {
  const dirs = new Set(jumps.map((j) => Math.sign(j.delta)));
  return dirs.has(1) && dirs.has(-1) ? 'H' : 'S';
}

/** Round number and correction for the Hilfsaufgabe, e.g. 27 -> 30 and 3. */
export function helperParts(t: Task) {
  const round = Math.ceil(t.b / 10) * 10;
  return { round, corr: round - t.b, helper: t.a + sign(t.op) * round };
}

/** Solve a task with one of the book's strategies; null if the strategy does not fit. */
export function solve(task: Task, variant: Variant): Solution | null {
  const s = sign(task.op);
  const { a, b } = task;
  const result = resultOf(task);
  if (result < 0 || result > 100) return null;
  let deltas: number[];
  if (variant === 'ZE') {
    const tens = Math.floor(b / 10) * 10;
    const ones = b % 10;
    if (tens === 0 || ones === 0) return null;
    deltas = [s * tens, s * ones];
  } else if (variant === 'NZ') {
    const first = task.op === '-' ? a % 10 : (10 - (a % 10)) % 10;
    if (first === 0 || first >= b) return null;
    deltas = [s * first, s * (b - first)];
  } else {
    const { round, corr, helper } = helperParts(task);
    if (corr === 0 || helper < 0 || helper > 100) return null;
    deltas = [s * round, -s * corr];
  }
  const jumps = chain(a, deltas);
  return { task, variant, strategy: variant === 'H' ? 'H' : 'S', jumps, result };
}

/** Ergänzen: count up from the smaller to the bigger number, stopping at the next ten. The distance is the result. */
export function ergaenzen({ a, b }: Task): Jump[] {
  const ten = Math.ceil(b / 10) * 10;
  return chain(b, ten > b && ten < a ? [ten - b, a - ten] : [a - b]);
}

/** Best-fitting strategy for a task: H near a round ten, otherwise stepwise. */
export function preferredVariant(task: Task): Variant {
  if (task.b % 10 >= 7 && solve(task, 'H')) return 'H';
  return 'ZE';
}

/** Strategy descriptions in the wording of workbook format 3 ("Verbinde"). */
export function beschreibung(variant: Variant, op: Op): string {
  const w = words(op);
  if (variant === 'ZE') return `Ich rechne schrittweise. Erst die Zehner ${w.hin}, dann noch die Einer.`;
  if (variant === 'NZ') return `Ich rechne schrittweise. Zuerst zum Nachbarzehner, dann den Rest ${w.hin}.`;
  return `Ich rechne mit einer Hilfsaufgabe. Dann rechne ich die Einer wieder ${w.her}, die ich zu viel ${w.hin}gegangen bin.`;
}

/** The idea behind a way of calculating, explained with the numbers of the task. */
export function idee(variant: Variant, task: Task): string {
  const w = words(task.op);
  if (variant === 'NZ') return `Zuerst zum Nachbarzehner, dann den Rest. Auch das ist schrittweise: Alle Sprünge gehen ${w.hin}.`;
  if (variant === 'ZE') return `Ich springe nur in eine Richtung (${w.hin}), bis ich alles ${w.getan} habe.`;
  const { round, corr } = helperParts(task);
  const near = corr <= 3 ? `${task.b} ist fast ${round}. ` : '';
  const cap = w.rechne[0].toUpperCase() + w.rechne.slice(1);
  return `Ich springe absichtlich zu weit und gehe dann wieder ein Stück ${w.her}. ${near}${cap} ${round} ist leichter, aber das ${corr === 1 ? 'ist' : 'sind'} ${corr} zu viel.`;
}

/** Sentence frame for saying the calculation aloud, split into parts. */
export function sprechsatz(sol: Solution): string[] {
  const w = words(sol.task.op);
  const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
  const [j1, j2] = sol.jumps;
  if (sol.variant === 'H') {
    return [
      `${cap(w.rechne)} ${Math.abs(j1.delta)} ist ${j1.to}.`,
      `Ich habe ${Math.abs(j2.delta)} zu viel ${w.getan},`,
      `also ${w.gegen} ${Math.abs(j2.delta)} ist ${j2.to}.`,
    ];
  }
  if (sol.variant === 'NZ') {
    return [
      `Erst ${w.rechne} ${Math.abs(j1.delta)} bis zum Nachbarzehner ${j1.to}.`,
      `Dann noch den Rest:`,
      `${w.rechne} ${Math.abs(j2.delta)} ist ${j2.to}.`,
    ];
  }
  return [
    `Erst die Zehner: ${w.rechne} ${Math.abs(j1.delta)} ist ${j1.to}.`,
    `Dann noch die Einer:`,
    `${w.rechne} ${Math.abs(j2.delta)} ist ${j2.to}.`,
  ];
}

export const STRATEGY_NAME: Record<Strategy, string> = {
  H: 'Mit Hilfsaufgabe (H)',
  S: 'Schrittweise (S)',
};

export const MERKSATZ_ERGAENZEN =
  'Liegen die beiden Zahlen nah beieinander? Dann starte bei der kleineren Zahl und springe vor bis zur größeren. Die Antwort ist, wie weit du gesprungen bist.';

export const MERKSATZ =
  'Alle Sprünge gehen in dieselbe Richtung = S. Erst zu weit springen und dann in die andere Richtung korrigieren = H.';
