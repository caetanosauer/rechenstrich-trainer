import { useEffect, useMemo, useRef } from 'react';

export interface Director {
  /** Resolves after ms; never resolves once the component is gone. */
  wait(ms: number): Promise<void>;
  /** Calls step(t) with t from 0 to 1 on every frame, ending exactly at 1. */
  tween(ms: number, step: (t: number) => void): Promise<void>;
}

/**
 * Timers and frame loops that stop when the component unmounts (also the StrictMode
 * test unmount), so a running sequence simply ends instead of touching stale state.
 */
export function useDirector(): Director {
  const alive = useRef(false);
  const timers = useRef(new Set<number>());
  const frames = useRef(new Set<number>());

  useEffect(() => {
    alive.current = true;
    const t = timers.current;
    const f = frames.current;
    return () => {
      alive.current = false;
      t.forEach((id) => window.clearTimeout(id));
      f.forEach((id) => cancelAnimationFrame(id));
      t.clear();
      f.clear();
    };
  }, []);

  return useMemo(() => {
    const later = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.current.delete(id);
        if (alive.current) fn();
      }, ms);
      timers.current.add(id);
      return id;
    };
    const wait = (ms: number) => new Promise<void>((res) => void later(ms, res));
    const tween = (ms: number, step: (t: number) => void) =>
      new Promise<void>((res) => {
        if (!alive.current) return;
        const t0 = performance.now();
        let done = false;
        const finish = () => {
          if (done || !alive.current) return;
          done = true;
          step(1);
          res();
        };
        const frame = (now: number) => {
          frames.current.delete(id);
          if (done || !alive.current) return;
          const t = (now - t0) / ms;
          if (t >= 1) return finish();
          step(Math.max(0, t));
          id = requestAnimationFrame(frame);
          frames.current.add(id);
        };
        let id = requestAnimationFrame(frame);
        frames.current.add(id);
        // Hidden tabs pause frames: the game must still go on.
        later(ms + 300, finish);
      });
    return { wait, tween };
  }, []);
}

export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
