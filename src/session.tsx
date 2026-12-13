import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { similarTask, type Difficulty } from './core/generator';
import { emptyProgress, loadProgress, recordAttempt, saveProgress, type Attempt, type Mode, type Progress } from './core/progress';
import { makeRng, randomSeed, type Rng } from './core/rng';
import type { Op, Solution, Strategy } from './core/types';

export type OpPref = Op | 'mix';

interface Session {
  progress: Progress;
  rng: Rng;
  opPref: OpPref;
  setOpPref(op: OpPref): void;
  record(a: Omit<Attempt, 't'>): void;
  vote(s: Strategy): void;
  addSterne(n: number): void;
  reset(): void;
}

const Ctx = createContext<Session | null>(null);
const OP_KEY = 'rechenstrich-trainer-op';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(loadProgress);
  const [opPref, setOp] = useState<OpPref>(() => {
    const v = localStorage.getItem(OP_KEY);
    return v === '+' || v === 'mix' ? v : '-';
  });
  const rng = useMemo(() => makeRng(randomSeed()), []);
  const update = (fn: (p: Progress) => Progress) =>
    setProgress((p) => {
      const next = fn(p);
      saveProgress(next);
      return next;
    });
  const value: Session = {
    progress,
    rng,
    opPref,
    setOpPref: (op) => {
      localStorage.setItem(OP_KEY, op);
      setOp(op);
    },
    record: (a) => update((p) => recordAttempt(p, a)),
    vote: (s) => update((p) => ({ ...p, vorlieben: { ...p.vorlieben, [s]: p.vorlieben[s] + 1 } })),
    addSterne: (n) => update((p) => ({ ...p, sterne: p.sterne + n })),
    reset: () => update(() => emptyProgress()),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('SessionProvider fehlt');
  return s;
}

/** Scaffold level (0 = most help) mapped to a generator difficulty. */
export const difficultyFor = (level: number): Difficulty => (level >= 2 ? 3 : 2);

/**
 * Task sequence for a practice mode. After a mistake the next task is a
 * similar one with full scaffolding (retry), then the normal flow continues.
 */
export function useTaskFlow<T>(mode: Mode, make: () => T, again: (prev: T) => T) {
  const { progress } = useSession();
  const [state, setState] = useState(() => ({ n: 0, sol: make(), retry: false }));
  const level = state.retry ? 0 : (progress.level[mode] ?? 0);
  const next = (hadMistake: boolean) =>
    setState((s) => {
      const retry = hadMistake && !s.retry;
      return { n: s.n + 1, sol: retry ? again(s.sol) : make(), retry };
    });
  return { ...state, level, next };
}

export function useTasks(mode: Mode, make: () => Solution) {
  const { rng } = useSession();
  return useTaskFlow(mode, make, (prev) => similarTask(rng, prev, 2));
}
