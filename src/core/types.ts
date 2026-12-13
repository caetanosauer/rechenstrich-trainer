export type Op = '+' | '-';
/** H = Hilfsaufgabe, S = Schrittweise (labels from the workbook). */
export type Strategy = 'H' | 'S';
/** ZE = erst Zehner, dann Einer. NZ = zuerst zum Nachbarzehner. H = Hilfsaufgabe. */
export type Variant = 'ZE' | 'NZ' | 'H';

export interface Task {
  a: number;
  op: Op;
  b: number;
}

export interface Jump {
  from: number;
  to: number;
  /** Signed size: negative = backward (left). */
  delta: number;
}

export interface Solution {
  task: Task;
  variant: Variant;
  strategy: Strategy;
  jumps: Jump[];
  result: number;
}

export type MistakeId =
  | 'korrektur_vergessen' // 1: only the helper step, correction jump missing
  | 'korrektur_falsch' // 2: correction has wrong size or direction
  | 'richtung_gelesen' // 3: backward jumps added instead of subtracted
  | 'reihenfolge' // 4: smaller number placed right of a bigger one
  | 'hs_verwechselt' // 5: H and S confused
  | 'sprung_ignoriert' // 6: one of two jumps ignored when reading
  | 'sonstiges';

export const MISTAKES: { id: MistakeId; label: string }[] = [
  { id: 'korrektur_vergessen', label: 'Korrektursprung vergessen (H)' },
  { id: 'korrektur_falsch', label: 'Korrektur: Größe oder Richtung falsch' },
  { id: 'richtung_gelesen', label: 'Rückwärtssprung addiert statt abgezogen' },
  { id: 'reihenfolge', label: 'Zahlen in falscher Reihenfolge / Richtung' },
  { id: 'hs_verwechselt', label: 'H und S verwechselt' },
  { id: 'sprung_ignoriert', label: 'Einen Sprung übersehen' },
  { id: 'sonstiges', label: 'Sonstige Rechenfehler' },
];

export interface Finding {
  mistake: MistakeId;
  /** Input field the finding refers to (for highlighting). */
  field?: string;
  message: string;
  /** Index of the jump to flash on the Rechenstrich. */
  flashJump?: number;
}

export interface CheckResult {
  correct: boolean;
  findings: Finding[];
}
