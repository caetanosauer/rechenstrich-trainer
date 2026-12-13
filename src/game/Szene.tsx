/**
 * The Froschsprung stage: one SVG pond whose water line is the Rechenstrich.
 * Props describe the state of the task; the animations are run imperatively through
 * the ref (hop, oops, catchFly) and resolve when they are over, so the caller can lock input.
 */
import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { layout } from '../components/Rechenstrich';
import { fmtDelta } from '../core/strategy';
import { easeInOut, easeOut, lerp, useDirector } from './anim';
import { Backdrop, Fly, Frog, FROG_MOUTH, LilyPad, Shadow, Splash, type FrogPose } from './art';
import * as sound from './sound';
import './szene.css';

export interface SzeneHandle {
  /** Hop from the current number; onLand runs at touchdown (commit the jump there). */
  hop(delta: number, opts: { final: boolean; onLand(): void }): Promise<void>;
  oops(): Promise<void>;
  catchFly(): Promise<void>;
}

interface Props {
  start: number;
  result: number;
  /** Extra values that keep the scale stable while jumps are added. */
  domain: number[];
  jumps: number[];
  /** Chosen jump that is not calculated yet. */
  pending: number | null;
  pads: number[];
  mood: 'idle' | 'sleep' | 'happy';
  fly: boolean;
}

const TOP = 60; // sky above the arc band
const Y = TOP + 112; // water line = number line
const H = Y + 72;
const PAD = 40;
/** Frog size in scene units; the art is ~52 wide at scale 1. */
const S = 1.2;
const FLY_UP = 58;
const FLY_S = 1.4;

const Bg = memo(Backdrop);

/** viewBox width for the measured CSS width: narrower screens get a narrower box, so things stay big. */
const widthFor = (css: number) => (lastWidth = Math.max(380, Math.min(640, Math.round(css / 1.15 / 10) * 10)));
/** Last measured width, so a new task starts at the right size. */
let lastWidth = 600;

interface Arc {
  x1: number;
  x2: number;
  h: number;
  inset: number;
  shift: number;
}

/** Arc heights as in Rechenstrich: wide jumps higher, a big arc over a small one steeper. */
function arcs(xs: number[]): Arc[] {
  const spans = xs.slice(1).map((x2, i) => [Math.min(xs[i], x2), Math.max(xs[i], x2)]);
  const out = spans.map(([l, r], i) => ({ x1: xs[i], x2: xs[i + 1], h: Math.min(62, Math.max(28, 16 + 0.2 * (r - l))), inset: 0.12, shift: 0 }));
  spans.forEach(([l, r], i) => {
    spans.forEach(([ol, or], o) => {
      if (o !== i && ol <= l && or >= r && or - ol > r - l) {
        out[i].h = Math.min(out[i].h, 20);
        out[o].h = Math.max(out[o].h, 92);
        out[o].inset = 0.07;
        out[i].shift = 12 * Math.sign(ol + or - l - r);
      }
    });
  });
  return out;
}

function arcPath({ x1, x2, h, inset }: Arc) {
  const dx = x2 - x1;
  const cy = Y - 1.33 * h;
  return `M ${x1} ${Y} C ${x1 + inset * dx} ${cy}, ${x2 - inset * dx} ${cy}, ${x2} ${Y}`;
}

/** Point and tangent angle (degrees, screen coordinates) on the arc at t. */
function arcAt({ x1, x2, h, inset }: Arc, t: number) {
  const dx = x2 - x1;
  const cy = Y - 1.33 * h;
  const px = [x1, x1 + inset * dx, x2 - inset * dx, x2];
  const py = [Y, cy, cy, Y];
  const u = 1 - t;
  const b = (p: number[]) => u * u * u * p[0] + 3 * u * u * t * p[1] + 3 * u * t * t * p[2] + t * t * t * p[3];
  const d = (p: number[]) => 3 * u * u * (p[1] - p[0]) + 6 * u * t * (p[2] - p[1]) + 3 * t * t * (p[3] - p[2]);
  return { x: b(px), y: b(py), dx: d(px), dy: d(py) };
}

/** Keeps neighbours at least `gap` apart (the frog is wide), still filling x0..x1. */
function spread(pos: Map<number, number>, gap: number, x0: number, x1: number) {
  const vs = [...pos.keys()].sort((a, b) => a - b);
  if (vs.length < 2) return pos;
  let xs = vs.map((v) => pos.get(v)!);
  for (let k = 0; k < 4; k++) {
    for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap);
    const [a, b] = [xs[0], xs[xs.length - 1]];
    xs = xs.map((x) => x0 + ((x - a) * (x1 - x0)) / (b - a));
  }
  return new Map(vs.map((v, i) => [v, xs[i]]));
}

/** Positions that glide to their new place when the scale changes. */
function useGliding(target: Map<number, number>, width: number) {
  const key = [...target].map(([k, v]) => `${k}:${v.toFixed(1)}`).join(',');
  const widthRef = useRef(width);
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);
  const targetRef = useRef(target);
  targetRef.current = target;
  useEffect(() => {
    const goal = targetRef.current;
    const from = shownRef.current;
    const t0 = performance.now();
    const set = (m: Map<number, number>) => {
      shownRef.current = m;
      setShown(m);
    };
    // A new screen size jumps straight to the new places.
    if (widthRef.current !== width) {
      widthRef.current = width;
      set(goal);
      return;
    }
    let id = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 380);
      const e = easeOut(t);
      const m = new Map<number, number>();
      goal.forEach((v, k) => m.set(k, from.has(k) ? lerp(from.get(k)!, v, e) : v));
      set(m);
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    const snap = window.setTimeout(() => set(goal), 600);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(snap);
    };
  }, [key, width]);
  const fresh = widthRef.current !== width;
  return (v: number) => (fresh ? target.get(v) : shown.get(v)) ?? target.get(v) ?? PAD;
}

interface Motion {
  x: number;
  y: number;
  rot: number;
}

export const Szene = forwardRef<SzeneHandle, Props>(function Szene({ start, result, domain, jumps, pending, pads, mood, fly }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(() => lastWidth);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(widthFor(el.clientWidth));
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(widthFor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points = [start];
  for (const d of jumps) points.push(points[points.length - 1] + d);
  const current = points[points.length - 1];
  const all = pending === null ? points : [...points, current + pending];
  const target = spread(layout([...all, ...domain], PAD, W - PAD), 42, PAD, W - PAD);
  const X = useGliding(target, W);
  const tx = (v: number) => target.get(v)!;
  const arcList = arcs(all.map(X));
  const fs = W < 480 ? 24 : 22;

  const dir = useDirector();
  const [pose, setPose] = useState<{ pose: FrogPose; facing: 1 | -1 } | null>(null);
  const [motion, setMotion] = useState<Motion | null>(null);
  const [shake, setShake] = useState(0);
  const [tongue, setTongue] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [flyAt, setFlyAt] = useState<{ x: number; y: number; s: number } | null>(null);
  const [flyGone, setFlyGone] = useState(false);
  const [splashes, setSplashes] = useState<{ id: number; x: number }[]>([]);

  // Face the chosen jump, otherwise the fly.
  const lastFacing = useRef<1 | -1>(result >= start ? 1 : -1);
  const wantFacing = pending !== null ? Math.sign(pending) : Math.sign(result - current);
  if (wantFacing) lastFacing.current = wantFacing as 1 | -1;
  const facing = pose?.facing ?? lastFacing.current;
  const basePose: FrogPose = mood === 'sleep' ? 'sleep' : mood === 'happy' ? 'happy' : 'sit';

  // Latest values for the animations, which outlive the render that started them.
  const live = useRef({ tx, arcList, current, W, result, flyY: Y - FLY_UP });
  const flyPos = useRef<{ x: number; y: number } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      async hop(delta, { final, onLand }) {
        const { tx, current, W } = live.current;
        const from = current;
        const to = from + delta;
        const f: 1 | -1 = delta < 0 ? -1 : 1;
        const xs = [...live.current.arcList];
        const arc = { ...xs[xs.length - 1], x1: tx(from), x2: tx(to) };
        const size = Math.abs(delta);

        setPose({ pose: 'crouch', facing: f });
        await dir.wait(170);
        sound.hop(size);
        setPose({ pose: 'jump', facing: f });
        let fled = false;
        const ms = Math.min(1050, 480 + 6 * size);
        await dir.tween(ms, (t) => {
          const e = 0.8 * t + 0.2 * easeInOut(t);
          const p = arcAt(arc, e);
          const a = (Math.atan2(p.dy, p.dx * f) * 180) / Math.PI;
          setMotion({ x: p.x, y: p.y, rot: f * (0.35 * a + 8) });
          if (final && !fled && t > 0.55) {
            fled = true;
            // The fly dodges ahead, so the tongue has somewhere to go.
            const hx = tx(to);
            const d = hx + f * 64 > W - 26 || hx + f * 64 < 26 ? -f : f;
            const goal = { x: hx + d * 64, y: Y - FLY_UP - 14 };
            flyPos.current = goal;
            void dir.tween(320, (u) => {
              const k = easeOut(u);
              setFlyAt({ x: lerp(hx, goal.x, k), y: lerp(live.current.flyY, goal.y, k) - 18 * Math.sin(Math.PI * u), s: 1 });
            });
          }
        });
        onLand();
        setMotion(null);
        setPose({ pose: 'land', facing: f });
        if (to % 10 === 0) {
          sound.splash();
          const id = Date.now();
          setSplashes((s) => [...s, { id, x: arc.x2 }]);
          void dir.wait(900).then(() => setSplashes((s) => s.filter((x) => x.id !== id)));
        } else sound.land();
        await dir.wait(210);
        setPose(final ? { pose: 'sit', facing: f } : null);
        await dir.wait(120);
      },

      async oops() {
        sound.wrong();
        setPose({ pose: 'oops', facing: lastFacing.current });
        setShake((n) => n + 1);
        await dir.wait(950);
        setPose(null);
      },

      async catchFly() {
        const { tx, result } = live.current;
        const fx = tx(result);
        const prey = flyPos.current ?? { x: fx + 60, y: Y - FLY_UP };
        const f: 1 | -1 = prey.x < fx ? -1 : 1;
        setPose({ pose: 'eat', facing: f });
        await dir.wait(110);
        const m = { x: fx + f * FROG_MOUTH.x * S, y: Y + FROG_MOUTH.y * S };
        await dir.tween(150, (t) => setTongue({ x1: m.x, y1: m.y, x2: lerp(m.x, prey.x, t), y2: lerp(m.y, prey.y, t) }));
        sound.snap();
        await dir.tween(260, (t) => {
          const k = t * t;
          const x = lerp(prey.x, m.x, k);
          const y = lerp(prey.y, m.y, k);
          setTongue({ x1: m.x, y1: m.y, x2: x, y2: y });
          setFlyAt({ x, y, s: 1 - 0.7 * k });
        });
        setTongue(null);
        setFlyGone(true);
        await dir.wait(380);
        setPose({ pose: 'happy', facing: f });
        await dir.wait(500);
      },
    }),
    [dir],
  );

  // Frog and its shadow.
  const fx = motion?.x ?? X(current);
  const fy = motion?.y ?? Y;
  const lift = Math.min(1, (Y - fy) / 110);

  // Landing numbers below the line; close neighbours take turns on a second row.
  const labels: { v: number; text: string | null; x: number; row: number }[] = [];
  all.forEach((v, i) => {
    if (labels.some((l) => l.v === v)) return;
    const text = i === points.length ? null : String(v);
    labels.push({ v, text, x: X(v), row: 0 });
  });
  const sorted = [...labels].sort((a, b) => a.x - b.x);
  sorted.forEach((l, i) => {
    const prev = sorted[i - 1];
    if (prev && prev.row === 0 && l.x - prev.x < fs * 1.75) l.row = 1;
  });

  // The fly rises when the frog comes close, so they do not overlap.
  const near = Math.max(0, 1 - Math.abs(fx - X(result)) / 60);
  const flyHome = { x: X(result), y: Y - FLY_UP - 34 * near };
  live.current = { tx, arcList, current, W, result, flyY: flyHome.y };
  const showFly = fly && !flyGone;
  const fly0 = flyAt ?? { ...flyHome, s: 1 };

  return (
    <div className="sz" ref={box}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Rechenstrich: Start ${start}${jumps.map((d) => ` ${fmtDelta(d)}`).join('')}. Der Frosch sitzt auf ${current}.`}
      >
        <Bg width={W} height={H} waterY={Y} />

        {pads.map((p) => (
          <g key={p} transform={`translate(${X(p)} ${Y + 3})`}>
            <g className="sz-pop">
              <LilyPad flower={(p / 10) % 2 === 1} />
            </g>
          </g>
        ))}

        <line x1={12} y1={Y} x2={W - 12} y2={Y} className="sz-line" />

        {arcList.map((a, i) => {
          const d = all[i + 1] - all[i];
          const isPending = pending !== null && i === arcList.length - 1;
          const angle = (Math.atan2(1.33 * a.h, a.inset * (a.x2 - a.x1)) * 180) / Math.PI;
          return (
            <g key={i} className={`sz-jump ${d < 0 ? 'sz-back' : 'sz-fwd'} ${isPending ? 'sz-pending' : ''}`}>
              <path d={arcPath(a)} pathLength={1} className="sz-arc" />
              <polygon points="0,0 -13,-6 -13,6" transform={`translate(${a.x2} ${Y}) rotate(${angle})`} className="sz-head" />
            </g>
          );
        })}

        {showFly && <line x1={X(result)} y1={Y - 9} x2={X(result)} y2={Y + 9} className="sz-tick sz-ziel" />}
        {labels.map((l) => (
          <g key={l.v}>
            <line x1={l.x} y1={Y - 8} x2={l.x} y2={Y + 8} className="sz-tick" />
            {l.text === null ? (
              <rect x={l.x - 19} y={Y + 13 + l.row * fs} width={38} height={fs + 8} rx={7} className="sz-box" />
            ) : (
              <text x={l.x} y={Y + 13 + fs + l.row * fs} textAnchor="middle" className={`sz-num ${l.v === start ? 'sz-start' : ''}`} fontSize={fs + 2}>
                {l.text}
              </text>
            )}
          </g>
        ))}

        <g transform={`translate(${fx} ${Y + 2})`}>
          <g opacity={1 - 0.5 * lift}>
            <Shadow width={46 * S * (1 - 0.45 * lift)} />
          </g>
        </g>
        <g transform={`translate(${fx} ${fy}) rotate(${motion?.rot ?? 0} 0 ${-24 * S}) scale(${S})`}>
          <g key={shake} className={shake ? 'sz-shake' : undefined}>
            <Frog pose={pose?.pose ?? basePose} facing={facing} />
          </g>
        </g>

        {/* Jump sizes above the frog, so it never hides them. */}
        {arcList.map((a, i) => {
          const d = all[i + 1] - all[i];
          return (
            <text
              key={i}
              x={(a.x1 + a.x2) / 2 + a.shift}
              y={Y - a.h - 9}
              textAnchor="middle"
              className={`sz-size ${d < 0 ? 'sz-back' : 'sz-fwd'} ${pending !== null && i === arcList.length - 1 ? 'sz-pending' : ''}`}
              fontSize={fs}
            >
              {fmtDelta(d)}
            </text>
          );
        })}

        {tongue && (
          <g className="sz-tongue">
            <line {...tongue} />
            <circle cx={tongue.x2} cy={tongue.y2} r={4.5} />
          </g>
        )}

        {showFly && (
          <>
            {!flyAt && (
              <g transform={`translate(${flyHome.x} ${Y + 2})`}>
                <Shadow width={18} />
              </g>
            )}
            <g transform={`translate(${fly0.x} ${fly0.y}) scale(${FLY_S * fly0.s})`}>
              <g className={flyAt ? undefined : 'sz-buzz'}>
                <Fly />
              </g>
            </g>
          </>
        )}

        {splashes.map((s) => (
          <g key={s.id} transform={`translate(${s.x} ${Y}) scale(1.4)`}>
            <Splash />
          </g>
        ))}
      </svg>
    </div>
  );
});
