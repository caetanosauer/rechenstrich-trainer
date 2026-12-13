import { classifyJumps, ergaenzen, fmtDelta, helperParts, MERKSATZ, opSymbol, resultOf, sign, words } from './strategy';
import type { CheckResult, Finding, Jump, Op, Solution, Strategy, Task } from './types';

const done = (findings: Finding[]): CheckResult => ({ correct: findings.length === 0, findings });

// ---------- Lesen: "Welche Aufgabe wurde gerechnet?" ----------

export interface LesenAnswer {
  a?: number;
  op?: Op;
  b?: number;
  result?: number;
  strategy?: Strategy;
}

export function checkLesen(sol: Solution, ans: LesenAnswer): CheckResult {
  const { task, jumps, result } = sol;
  const d = jumps.map((j) => j.delta);
  const abs = d.map(Math.abs);
  const two = jumps.length === 2;
  const opposite = two && Math.sign(d[0]) !== Math.sign(d[1]);
  const small = two && abs[1] < abs[0] ? 1 : 0;
  const findings: Finding[] = [];

  if (ans.a !== task.a) {
    findings.push({
      mistake: 'sonstiges',
      field: 'a',
      message: 'Die erste Zahl ist die Startzahl. Sie steht dort, wo der erste Sprung losgeht.',
    });
  }

  if (ans.b !== task.b) {
    if (opposite && ans.b === abs[0] + abs[1]) {
      findings.push({
        mistake: 'richtung_gelesen',
        field: 'b',
        flashJump: 1,
        message: `Achtung: Der kleine Sprung (${fmtDelta(d[1])}) geht in die andere Richtung! Du darfst ihn nicht dazuzählen, du musst ihn abziehen: ${abs[0]} − ${abs[1]} = ${task.b}.`,
      });
    } else if (two && (ans.b === abs[0] || ans.b === abs[1])) {
      const ignored = ans.b === abs[0] ? 1 : 0;
      if (opposite && ignored === 1) {
        findings.push({
          mistake: 'korrektur_vergessen',
          field: 'b',
          flashJump: 1,
          message: `Du hast nur den großen Sprung gelesen. Schau auf den kleinen Sprung — der gehört noch dazu! ${abs[0]} − ${abs[1]} = ${task.b}.`,
        });
      } else {
        findings.push({
          mistake: 'sprung_ignoriert',
          field: 'b',
          flashJump: ignored,
          message: `Hier sind zwei Sprünge! Beide gehören zur Aufgabe: ${abs[0]} + ${abs[1]} = ${task.b}.`,
        });
      }
    } else {
      findings.push({
        mistake: 'sonstiges',
        field: 'b',
        message: 'Die zweite Zahl sagt, wie weit es insgesamt vom Start bis zum Ende geht. Schau dir alle Sprünge an.',
      });
    }
  }

  if (ans.op !== task.op) {
    const dir = d[0] < 0 ? 'nach links (zurück)' : 'nach rechts (vor)';
    findings.push({
      mistake: 'richtung_gelesen',
      field: 'op',
      flashJump: 0,
      message: `Der große Sprung geht ${dir}. Nach links heißt Minus, nach rechts heißt Plus.`,
    });
  }

  if (ans.result !== result) {
    if (two && ans.result === jumps[0].to) {
      findings.push({
        mistake: opposite ? 'korrektur_vergessen' : 'sprung_ignoriert',
        field: 'result',
        flashJump: 1,
        message: `Du bist bei ${jumps[0].to} stehen geblieben. Schau auf den ${small === 1 ? 'kleinen' : 'zweiten'} Sprung — der gehört noch dazu!`,
      });
    } else {
      findings.push({
        mistake: 'sonstiges',
        field: 'result',
        message: 'Das Ergebnis ist die Zahl, bei der der letzte Sprung landet.',
      });
    }
  }

  if (ans.strategy !== sol.strategy) findings.push(strategyFinding(sol.jumps, task.op));
  return done(findings);
}

/** Explains why a line is H or S (mistake 5). */
export function strategyFinding(jumps: { delta: number }[], op: Op): Finding {
  const w = words(op);
  const real = classifyJumps(jumps);
  const message =
    real === 'S'
      ? `Schau genau: Alle Sprünge gehen in dieselbe Richtung (${w.hin}). Das ist schrittweise (S). Merke: ${MERKSATZ}`
      : `Schau genau: Hier wurde zu weit gesprungen (${fmtDelta(jumps[0].delta)}) und dann wieder ${w.her} korrigiert (${fmtDelta(jumps[jumps.length - 1].delta)}). Das ist eine Hilfsaufgabe (H).`;
  return { mistake: 'hs_verwechselt', field: 'strategy', message };
}

// ---------- Result only ----------

/** Diagnoses a wrong final result; null if it is right. */
export function diagnoseErgebnis(task: Task, answer: number, usedH?: boolean): Finding | null {
  const s = sign(task.op);
  const w = words(task.op);
  if (answer === resultOf(task)) return null;
  const { round, corr, helper } = helperParts(task);
  if (corr > 0 && (usedH ?? corr <= 3)) {
    if (answer === helper) {
      return {
        mistake: 'korrektur_vergessen',
        flashJump: 1,
        message: `Du bist bei ${helper} stehen geblieben. Du hast ${round} ${w.getan}, es sollen aber nur ${task.b} sein. Schau auf den kleinen Sprung — der gehört noch dazu!`,
      };
    }
    if (answer === helper + s * corr) {
      return {
        mistake: 'korrektur_falsch',
        flashJump: 1,
        message: `Du hast schon ${corr} zu viel ${w.getan}. Dann musst du wieder ${w.her}: ${helper} ${opSymbol(task.op === '-' ? '+' : '-')} ${corr}.`,
      };
    }
    const off = (answer - helper) * -s;
    if (off > 0 && off <= 9) {
      return {
        mistake: 'korrektur_falsch',
        flashJump: 1,
        message: `Von ${task.b} bis ${round} sind es ${corr}, nicht ${off}. Du hast ${corr} zu viel ${w.getan}.`,
      };
    }
  }
  const tens = Math.floor(task.b / 10) * 10;
  if (answer === task.a + s * tens) {
    return {
      mistake: 'sprung_ignoriert',
      flashJump: 1,
      message: `Du hast erst die Zehner gerechnet (${w.rechne} ${tens}). Die ${task.b % 10} Einer fehlen noch!`,
    };
  }
  return { mistake: 'sonstiges', message: 'Das stimmt noch nicht ganz. Rechne Schritt für Schritt nach.' };
}

// ---------- Rechenweg: two step lines ----------

export interface StepLine {
  a?: number;
  op?: Op;
  b?: number;
  r?: number;
}

const filled = (l: StepLine) => l.a !== undefined && l.op !== undefined && l.b !== undefined && l.r !== undefined;
const blank = (l: StepLine) => l.b === undefined && l.r === undefined;
const calc = (l: StepLine) => l.a! + sign(l.op!) * l.b!;

export interface RechenwegResult extends CheckResult {
  /** Jumps she actually calculated (only when everything is right). */
  jumps?: Jump[];
  strategy?: Strategy;
}

/** Accepts every correct two-step path and diagnoses the typical H mistakes. */
export function checkRechenweg(task: Task, lines: [StepLine, StepLine]): RechenwegResult {
  const [l1, l2] = lines;
  const w = words(task.op);
  const findings: Finding[] = [];
  const target = resultOf(task);

  if (!filled(l1)) {
    return done([{ mistake: 'sonstiges', field: 'l1', message: 'Fülle zuerst die erste Zeile ganz aus.' }]);
  }
  if (l1.a !== task.a) {
    findings.push({ mistake: 'sonstiges', field: 'l1a', message: `Die erste Rechnung beginnt mit der Startzahl ${task.a}.` });
  }
  if (l1.op !== task.op) {
    findings.push({
      mistake: 'reihenfolge',
      field: 'l1op',
      message: `Das ist eine ${w.Aufgabe}. Der erste Schritt geht ${w.hin}: Rechne ${w.rechne}.`,
    });
  }
  if (findings.length) return done(findings);
  if (l1.r !== calc(l1)) {
    return done([{ mistake: 'sonstiges', field: 'l1r', message: `Rechne noch einmal nach: ${l1.a} ${opSymbol(l1.op!)} ${l1.b} = ?` }]);
  }

  // over > 0: she jumped too far (Hilfsaufgabe). over < 0: something is still missing.
  const over = l1.b! - task.b;
  if (over === 0) {
    return done([{ mistake: 'sonstiges', field: 'l2', message: 'Richtig gerechnet! Zeig aber deinen Rechenweg in zwei Schritten.' }]);
  }
  if (blank(l2)) {
    if (over > 0) {
      return done([
        {
          mistake: 'korrektur_vergessen',
          field: 'l2',
          flashJump: 1,
          message: `Du bist bei ${l1.r} stehen geblieben. Du hast ${l1.b} ${w.getan}, es sollen aber nur ${task.b} sein. Das sind ${over} zu viel — korrigiere in der zweiten Zeile!`,
        },
      ]);
    }
    return done([
      { mistake: 'sprung_ignoriert', field: 'l2', flashJump: 1, message: `Du hast erst ${l1.b} ${w.getan}. Es fehlen noch ${-over}!` },
    ]);
  }
  if (!filled(l2)) {
    return done([{ mistake: 'sonstiges', field: 'l2', message: 'Fülle auch die zweite Zeile ganz aus.' }]);
  }
  if (l2.a !== l1.r) {
    return done([
      { mistake: 'sonstiges', field: 'l2a', message: `Die zweite Rechnung geht dort weiter, wo die erste aufgehört hat: bei ${l1.r}.` },
    ]);
  }
  if (over > 0) {
    if (l2.op === task.op) {
      findings.push({
        mistake: 'korrektur_falsch',
        field: 'l2op',
        flashJump: 1,
        message: `Du hast schon ${over} zu viel ${w.getan}. Jetzt musst du wieder ${w.her}: ${w.gegen} ${over}.`,
      });
    } else if (l2.b !== over) {
      findings.push({
        mistake: 'korrektur_falsch',
        field: 'l2b',
        flashJump: 1,
        message: `Von ${task.b} bis ${l1.b} sind es ${over}, nicht ${l2.b}. Du hast ${over} zu viel ${w.getan}.`,
      });
    }
  } else if (l2.op !== task.op) {
    findings.push({ mistake: 'reihenfolge', field: 'l2op', message: `Es fehlen noch ${-over}. Du musst weiter ${w.hin}.` });
  } else if (l2.b !== -over) {
    findings.push({
      mistake: 'sonstiges',
      field: 'l2b',
      message: `Du hast schon ${l1.b} ${w.getan}. Bis ${task.b} fehlen noch ${-over}, nicht ${l2.b}.`,
    });
  }
  if (findings.length) return done(findings);
  if (l2.r !== calc(l2) || l2.r !== target) {
    return done([{ mistake: 'sonstiges', field: 'l2r', message: `Rechne noch einmal nach: ${l2.a} ${opSymbol(l2.op!)} ${l2.b} = ?` }]);
  }
  const jumps: Jump[] = [
    { from: l1.a!, to: l1.r!, delta: l1.r! - l1.a! },
    { from: l2.a!, to: l2.r!, delta: l2.r! - l2.a! },
  ];
  return { correct: true, findings: [], jumps, strategy: classifyJumps(jumps) };
}

// ---------- "Rechne Zehner und Einer extra" ----------

/** Fields: tens line, ones line, sum line (each a, b, result). */
export type ZehnerEinerAnswer = Record<'za' | 'zb' | 'zr' | 'ea' | 'eb' | 'er' | 'sa' | 'sb' | 'sr', number | undefined>;

export function zehnerEinerSolution(task: Task): Record<keyof ZehnerEinerAnswer, number> {
  const za = Math.floor(task.a / 10) * 10;
  const zb = Math.floor(task.b / 10) * 10;
  const ea = task.a % 10;
  const eb = task.b % 10;
  const s = sign(task.op);
  const zr = za + s * zb;
  const er = ea + s * eb;
  return { za, zb, zr, ea, eb, er, sa: zr, sb: er, sr: resultOf(task) };
}

export function checkZehnerEiner(task: Task, ans: ZehnerEinerAnswer): CheckResult {
  const x = zehnerEinerSolution(task);
  const op = opSymbol(task.op);
  const findings: Finding[] = [];
  const add = (field: string, message: string) => findings.push({ mistake: 'sonstiges', field, message });
  if (ans.za !== x.za || ans.zb !== x.zb) {
    add(ans.za !== x.za ? 'za' : 'zb', `Erst die Zehner: ${task.a} hat ${x.za / 10} Zehner (${x.za}), ${task.b} hat ${x.zb / 10} Zehner (${x.zb}).`);
  } else if (ans.zr !== x.zr) add('zr', `Rechne die Zehner noch einmal: ${x.za} ${op} ${x.zb} = ?`);
  if (ans.ea !== x.ea || ans.eb !== x.eb) {
    add(ans.ea !== x.ea ? 'ea' : 'eb', `Dann die Einer: ${task.a} hat ${x.ea} Einer, ${task.b} hat ${x.eb} Einer.`);
  } else if (ans.er !== x.er) add('er', `Rechne die Einer noch einmal: ${x.ea} ${op} ${x.eb} = ?`);
  if (findings.length) return done(findings);
  if (ans.sa !== x.sa || ans.sb !== x.sb) {
    add(ans.sa !== x.sa ? 'sa' : 'sb', `Zum Schluss beide Ergebnisse zusammen: ${x.zr} + ${x.er}.`);
  } else if (task.op === '-' && ans.sr === x.sa - x.sb) {
    add('sr', `Die ${x.sb} Einer bleiben übrig, sie gehören dazu. Rechne zum Schluss plus: ${x.sa} + ${x.sb} = ?`);
  } else if (ans.sr !== x.sr) {
    add('sr', `Rechne noch einmal: ${x.sa} + ${x.sb} = ? Achtung, ${x.er} hat ${x.er >= 10 ? 'selbst einen Zehner' : 'nur Einer'}.`);
  }
  return done(findings);
}

// ---------- "Löse durch Ergänzen" ----------

/** `steps`: size of each jump she filled in; leave out if only the result was asked. */
export function checkErgaenzen(task: Task, ans: { steps?: (number | undefined)[]; result?: number }): CheckResult {
  const { a, b } = task;
  const jumps = ergaenzen(task);
  const result = resultOf(task);
  const wrong = ans.steps ? jumps.findIndex((j, i) => ans.steps![i] !== j.delta) : -1;
  if (wrong >= 0) {
    const { from, to } = jumps[wrong];
    return done([{ mistake: 'sonstiges', field: `j${wrong}`, flashJump: wrong, message: `Schau auf den blinkenden Sprung: Wie viel fehlt von ${from} bis ${to}?` }]);
  }
  const n = ans.result;
  if (n === result) return done([]);
  const finding = (message: string, mistake: Finding['mistake'] = 'sonstiges', flashJump?: number) =>
    done([{ mistake, field: 'result', message, flashJump }]);
  if (n === a || n === b) {
    return finding(`${n} steht schon in der Aufgabe. Gesucht ist, wie weit es von ${b} bis ${a} ist.`);
  }
  if (jumps.length === 2 && n === jumps[0].delta) {
    return finding(`Damit bist du erst bei ${jumps[0].to}. Wie viel fehlt noch bis ${a}? Zähle beide Sprünge zusammen.`, 'sprung_ignoriert', 1);
  }
  if (n === result + 1) return finding(`Fast! Die ${b} selbst zählst du nicht mit. Der erste Schritt geht von ${b} zu ${b + 1}.`);
  return finding(`Von ${b} bis ${a} ist es nur ein kleines Stück. Starte bei ${b} und zähle weiter bis ${a}.`);
}

// ---------- Zeichnen: checks at every step ----------

/** Checks the direction she chose for her next jump. */
export function checkSprungrichtung(task: Task, current: number, dir: 1 | -1, jumpsSoFar: number): Finding | null {
  const s = sign(task.op);
  const w = words(task.op);
  const remaining = resultOf(task) - current;
  if (jumpsSoFar === 0) {
    if (dir === s) return null;
    return {
      mistake: 'reihenfolge',
      message:
        task.op === '-'
          ? 'Bei Minus springst du zuerst zurück — nach links, zu den kleineren Zahlen.'
          : 'Bei Plus springst du zuerst vor — nach rechts, zu den größeren Zahlen.',
    };
  }
  if (remaining === 0 || Math.sign(remaining) === dir) return null;
  if (dir === s) {
    // Already too far and she wants to go even further.
    return {
      mistake: 'korrektur_falsch',
      message: `Du bist schon ${Math.abs(remaining)} zu weit ${w.hin} gesprungen. Jetzt musst du wieder ${w.her} korrigieren.`,
    };
  }
  return {
    mistake: 'reihenfolge',
    message: `Du hast noch nicht genug ${w.getan} — es fehlen noch ${Math.abs(remaining)}. Spring weiter ${w.hin}.`,
  };
}

/** Checks the landing number of a jump, including the ordering rule (mistake 4). */
export function checkLandung(from: number, delta: number, landing: number): Finding | null {
  if (landing === from + delta) return null;
  const size = Math.abs(delta);
  if (delta < 0 && landing >= from) {
    return {
      mistake: 'reihenfolge',
      message: `${landing} ist ${landing === from ? 'nicht kleiner' : 'größer'} als ${from}. Dein Sprung geht aber zurück, nach links — dort stehen die kleineren Zahlen. Rechne ${from} − ${size}.`,
    };
  }
  if (delta > 0 && landing <= from) {
    return {
      mistake: 'reihenfolge',
      message: `${landing} ist ${landing === from ? 'nicht größer' : 'kleiner'} als ${from}. Dein Sprung geht aber vor, nach rechts — dort stehen die größeren Zahlen. Rechne ${from} + ${size}.`,
    };
  }
  return { mistake: 'sonstiges', message: `Fast! Rechne noch einmal: ${from} ${delta < 0 ? '−' : '+'} ${size} = ?` };
}

/** Called when she says "Fertig": is she really at the result? */
export function checkFertig(task: Task, jumps: { delta: number }[]): Finding | null {
  const s = sign(task.op);
  const w = words(task.op);
  const moved = jumps.reduce((sum, j) => sum + j.delta, 0) * s;
  const current = task.a + moved * s;
  if (moved === task.b) return null;
  const hasCorrection = classifyJumps(jumps) === 'H';
  if (moved > task.b) {
    const over = moved - task.b;
    if (!hasCorrection) {
      return {
        mistake: 'korrektur_vergessen',
        flashJump: jumps.length,
        message: `Du bist bei ${current} stehen geblieben. Du hast ${moved} ${w.getan}, es sollen aber nur ${task.b} sein. Das sind ${over} zu viel — korrigiere mit einem kleinen Sprung ${w.her}!`,
      };
    }
    return {
      mistake: 'korrektur_falsch',
      flashJump: jumps.length - 1,
      message: `Zusammen hast du ${moved} ${w.getan}. Es sollen ${task.b} sein — das sind noch ${over} zu viel.`,
    };
  }
  const missing = task.b - moved;
  if (hasCorrection) {
    return {
      mistake: 'korrektur_falsch',
      flashJump: jumps.length - 1,
      message: `Du hast zu viel korrigiert. Zusammen hast du nur ${moved} ${w.getan}, es sollen ${task.b} sein.`,
    };
  }
  return { mistake: 'sonstiges', message: `Du hast erst ${moved} ${w.getan}. Es fehlen noch ${missing}.` };
}
