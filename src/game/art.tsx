/**
 * Art for the Froschsprung scene: each component returns an SVG <g> to place inside
 * someone else's <svg>. Units are SVG user units; position pieces with a parent
 * <g transform="translate(x y)">. Never put a CSS transform on these <g>s directly,
 * their inner groups carry the idle animations (art.css).
 *
 * Frog({ pose, facing })  origin bottom centre (where the feet touch), ~52 x 50 when sitting.
 *   pose: 'sit' | 'crouch' | 'jump' | 'land' | 'eat' | 'happy' | 'oops' | 'sleep' (FROG_POSES).
 *   facing: 1 looks right, -1 is mirrored. 'jump' is ~72 x 48, body centred near (0, -24),
 *   nose up; 'land' is ~64 x 36. 'sleep' adds a floating Zzz, 'happy' sparkles, 'oops' a sweat drop.
 * FROG_MOUTH              mouth opening of the 'eat' pose for facing 1 (mirror x for -1).
 * Fly()                   origin at its centre, ~26 x 24, wings flutter, hovers gently.
 * LilyPad({ flower })     origin at its centre, ~60 x 20 (flower rises ~16 above).
 * Backdrop({ width, height, waterY })  whole background from (0,0); the water surface at
 *   waterY is meant for the number line. Keeps the bands waterY-110..waterY and
 *   waterY..waterY+45 calm; decoration sits at the top and at the left and right edges.
 * Star({ filled })        origin at its centre, ~25 across; gold with a face, or grey.
 * Extras, all centred on their origin unless noted:
 *   Splash()   ~50 x 24 one-shot splash on the water surface (remount with a new key to replay).
 *   Droplet()  ~8 x 11 water drop.        Sparkle()  ~12 across, twinkles.
 *   Zzz()      origin bottom-left, ~24 x 30, floating.   Shadow({ width }) flat ellipse, default 44.
 */
import { useId, type ReactNode } from 'react';
import './art.css';

const C = {
  green: '#4ade80',
  shade: '#22c55e',
  dark: '#15803d',
  light: '#86efac',
  belly: '#fef9c3',
  cheek: '#f9a8d4',
  mouth: '#9f1239',
  tongue: '#f472b6',
  ink: '#1f2937',
  water1: '#7dd3fc',
  water2: '#38bdf8',
  water3: '#0ea5e9',
  padDark: '#16a34a',
  pink: '#f9a8d4',
  pinkDark: '#ec4899',
  reed: '#65a30d',
  reedDark: '#4d7c0f',
  cattail: '#92400e',
  cattailDark: '#78350f',
  sun: '#fde047',
  sunDark: '#facc15',
  gold: '#fbbf24',
  goldShade: '#f59e0b',
  goldDark: '#d97706',
};

/** Shapes drawn as one silhouette: a merged outline underneath, then the fills. Children must not set fill or stroke. */
function Blob({ fill, line = C.dark, w = 2, children }: { fill: string; line?: string; w?: number; children: ReactNode }) {
  return (
    <>
      <g fill={line} stroke={line} strokeWidth={w * 2} strokeLinejoin="round">
        {children}
      </g>
      <g fill={fill}>{children}</g>
    </>
  );
}

/** A round tube along a path (arms, legs, stalks). */
function Limb({ d, fill = C.green, line = C.dark, w = 6 }: { d: string; fill?: string; line?: string; w?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={line} strokeWidth={w + 4} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

// ---------------------------------------------------------------- Frog

export type FrogPose = 'sit' | 'crouch' | 'jump' | 'land' | 'eat' | 'happy' | 'oops' | 'sleep';
export const FROG_POSES: FrogPose[] = ['sit', 'crouch', 'jump', 'land', 'eat', 'happy', 'oops', 'sleep'];

type Eyes = 'open' | 'wide' | 'happy' | 'closed' | 'squeeze';
type Mouth = 'smile' | 'small' | 'open' | 'grin' | 'wobble';
type Arms = 'down' | 'up' | 'out' | 'splay';

/** Head centre of the seated frog; mouth and cheeks hang off it. */
const HEAD = { x: 8, y: -29 };
export const FROG_MOUTH = { x: HEAD.x + 18, y: HEAD.y + 5 };

function Eye({ x, y, kind, look = [1.6, 0.4], left, blink }: { x: number; y: number; kind: Eyes; look?: number[]; left?: boolean; blink?: boolean }) {
  const line = { fill: 'none', stroke: C.ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'happy':
      return <path d={`M ${x - 4.8} ${y + 2} Q ${x} ${y - 5} ${x + 4.8} ${y + 2}`} {...line} />;
    case 'closed':
      return <path d={`M ${x - 5} ${y - 0.5} Q ${x} ${y + 4.5} ${x + 5} ${y - 0.5}`} {...line} />;
    case 'squeeze':
      return <path d={left ? `M ${x - 3.5} ${y - 4} L ${x + 3} ${y} L ${x - 3.5} ${y + 4}` : `M ${x + 3.5} ${y - 4} L ${x - 3} ${y} L ${x + 3.5} ${y + 4}`} {...line} />;
  }
  const wide = kind === 'wide';
  const [lx, ly] = look;
  const pr = wide ? 2.8 : 4;
  return (
    <g className={blink ? 'art-frog-blink' : undefined}>
      <circle cx={x} cy={y} r={wide ? 7.6 : 6.8} fill="#fff" />
      <circle cx={x + lx} cy={y + ly} r={pr} fill={C.ink} />
      <circle cx={x + lx - pr * 0.35} cy={y + ly - pr * 0.4} r={wide ? 1.1 : 1.6} fill="#fff" />
    </g>
  );
}

function FrogMouth({ kind, hx, hy }: { kind: Mouth; hx: number; hy: number }) {
  const line = { fill: 'none', stroke: C.dark, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'smile':
      return <path d={`M ${hx + 4} ${hy + 4} Q ${hx + 10.5} ${hy + 8.5} ${hx + 16.5} ${hy + 3.5}`} {...line} />;
    case 'small':
      return <path d={`M ${hx + 8} ${hy + 5} Q ${hx + 11.5} ${hy + 7.5} ${hx + 15} ${hy + 4.5}`} {...line} />;
    case 'wobble':
      return <path d={`M ${hx + 5} ${hy + 6} q 2 -2.6 4 0 t 4 0 t 4 0`} {...line} />;
    case 'open':
      return (
        <g>
          <path
            d={`M ${hx + 4} ${hy + 2} Q ${hx + 12} ${hy - 1.5} ${hx + 19.5} ${hy - 1} Q ${hx + 22} ${hy + 6} ${hx + 17.5} ${hy + 11.5} Q ${hx + 9} ${hy + 13} ${hx + 4} ${hy + 2} Z`}
            fill={C.mouth}
            stroke={C.dark}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <ellipse cx={hx + 13} cy={hy + 9.5} rx={4.5} ry={2.2} fill={C.tongue} />
        </g>
      );
    case 'grin':
      return (
        <g>
          <path
            d={`M ${hx + 3} ${hy + 3} Q ${hx + 10} ${hy + 5} ${hx + 17} ${hy + 2} Q ${hx + 16} ${hy + 11} ${hx + 10} ${hy + 11} Q ${hx + 4} ${hy + 10} ${hx + 3} ${hy + 3} Z`}
            fill={C.mouth}
            stroke={C.dark}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <ellipse cx={hx + 10.5} cy={hy + 8.8} rx={3.6} ry={1.9} fill={C.tongue} />
        </g>
      );
  }
}

interface SeatedProps {
  eyes: Eyes;
  mouth: Mouth;
  look?: number[];
  arms?: Arms;
  blink?: boolean;
  throat?: boolean;
}

/** The seated frog (facing right) that most poses are built from. */
function Seated({ eyes, mouth, look, arms = 'down', blink, throat }: SeatedProps) {
  const h = HEAD;
  const splay = arms === 'splay';
  return (
    <g>
      {/* far arm, behind the body */}
      {arms === 'up' && (
        <>
          <Limb d="M -6 -22 Q -15 -27 -18 -36" fill={C.shade} />
          <Blob fill={C.shade}>
            <circle cx={-18.5} cy={-38.5} r={3.6} />
          </Blob>
        </>
      )}
      {arms === 'out' && (
        <>
          <Limb d="M -6 -20 Q -16 -23 -24 -30" fill={C.shade} />
          <Blob fill={C.shade}>
            <circle cx={-25.5} cy={-31.5} r={3.4} />
          </Blob>
        </>
      )}
      {(arms === 'down' || splay) && (
        <Blob fill={C.shade}>
          <ellipse cx={6} cy={-2.8} rx={5} ry={2.8} />
        </Blob>
      )}

      <Blob fill={C.green}>
        <ellipse cx={1} cy={-19} rx={21} ry={17} />
        <ellipse cx={h.x} cy={h.y} rx={17} ry={11} />
        <circle cx={-1} cy={-40} r={9} />
        <circle cx={15} cy={-41} r={9.5} />
      </Blob>
      <ellipse cx={8} cy={-13} rx={11} ry={10} fill={C.belly} />
      {throat && <ellipse className="art-frog-throat" cx={14} cy={-19.5} rx={7} ry={4.2} fill={C.belly} />}
      <ellipse cx={-8} cy={-29} rx={4.5} ry={2.2} transform="rotate(-30 -8 -29)" fill={C.light} />
      <circle cx={-14} cy={-22} r={2.2} fill={C.shade} />

      <Eye x={-1} y={-40} kind={eyes} look={look} left blink={blink} />
      <Eye x={15} y={-41} kind={eyes} look={look} blink={blink} />
      <ellipse cx={h.x - 0.5} cy={h.y + 1} rx={3.6} ry={2.3} fill={C.cheek} opacity={0.9} />
      <FrogMouth kind={mouth} hx={h.x} hy={h.y} />

      {/* near leg: haunch and long foot */}
      <Blob fill={C.green}>
        <ellipse cx={-13} cy={-12} rx={13} ry={11} />
      </Blob>
      <circle cx={-17} cy={-15} r={2.4} fill={C.shade} />
      <circle cx={-10} cy={-8.5} r={1.8} fill={C.shade} />
      <Blob fill={C.shade}>
        <ellipse cx={splay ? -15 : -8} cy={-3.2} rx={splay ? 17 : 13} ry={3.2} />
      </Blob>

      {/* near arm */}
      {arms === 'down' && (
        <>
          <Limb d="M 13 -15 Q 16.5 -9 16.5 -4.5" />
          <Blob fill={C.shade}>
            <ellipse cx={19} cy={-3.2} rx={5.5} ry={3.2} />
          </Blob>
        </>
      )}
      {splay && (
        <>
          <Limb d="M 13 -15 Q 20 -10 22 -4.5" />
          <Blob fill={C.shade}>
            <ellipse cx={26} cy={-3.2} rx={7} ry={3.2} />
          </Blob>
        </>
      )}
      {arms === 'up' && (
        <>
          <Limb d="M 14 -15 Q 26 -16 30 -27" />
          <Blob fill={C.shade}>
            <circle cx={31} cy={-29.5} r={3.6} />
          </Blob>
        </>
      )}
      {arms === 'out' && (
        <>
          <Limb d="M 13 -12 Q 21 -11 28 -14" />
          <Blob fill={C.shade}>
            <circle cx={30} cy={-14.5} r={3.4} />
          </Blob>
        </>
      )}
    </g>
  );
}

/** Webbed foot pointing left (backwards in a jump), heel at the origin. */
function WebFoot({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <Blob fill={C.shade}>
        <ellipse cx={-3} cy={0} rx={5} ry={3.2} />
        <circle cx={-8} cy={-3} r={2.1} />
        <circle cx={-9} cy={0.4} r={2.1} />
        <circle cx={-7.5} cy={3.6} r={2.1} />
      </Blob>
    </g>
  );
}

/** Mid-air: stretched out, nose up, back legs trailing. */
function Jumping() {
  const h = { x: 12, y: -29 };
  return (
    <g transform="rotate(-18 0 -24)">
      <Limb d="M -12 -27 L -23 -31 L -32 -33" fill={C.shade} w={5} />
      <WebFoot x={-33} y={-33.3} rot={14} />
      <Limb d="M 12 -18 Q 20 -17 27 -19" fill={C.shade} w={5} />
      <Blob fill={C.shade}>
        <circle cx={29} cy={-19.5} r={3} />
      </Blob>

      <Blob fill={C.green}>
        <ellipse cx={0} cy={-24} rx={22} ry={12} />
        <ellipse cx={h.x} cy={h.y} rx={15} ry={10} />
        <circle cx={5} cy={-37} r={8.5} />
        <circle cx={18} cy={-38} r={9} />
      </Blob>
      <ellipse cx={5} cy={-17.5} rx={13} ry={5} fill={C.belly} />
      <ellipse cx={-9} cy={-30} rx={4.5} ry={2} transform="rotate(-15 -9 -30)" fill={C.light} />
      <circle cx={-15} cy={-26} r={2.2} fill={C.shade} />

      <Eye x={5} y={-37} kind="open" look={[2.2, -0.6]} left />
      <Eye x={18} y={-38} kind="open" look={[2.2, -0.6]} />
      <ellipse cx={h.x - 0.5} cy={h.y + 1} rx={3.4} ry={2.2} fill={C.cheek} opacity={0.9} />
      <FrogMouth kind="grin" hx={h.x} hy={h.y} />

      <Blob fill={C.green}>
        <ellipse cx={-11} cy={-19} rx={10} ry={7} transform="rotate(-6 -11 -19)" />
      </Blob>
      <circle cx={-13} cy={-20} r={2} fill={C.shade} />
      <Limb d="M -17 -17 L -27 -16.5 L -34 -13" w={6} />
      <WebFoot x={-35} y={-12.5} rot={-18} />
      <Limb d="M 13 -14 Q 21 -12 29 -14" />
      <Blob fill={C.shade}>
        <circle cx={31} cy={-14.5} r={3.4} />
      </Blob>
    </g>
  );
}

function Figure({ pose }: { pose: FrogPose }) {
  switch (pose) {
    case 'sit':
      return <Seated eyes="open" mouth="smile" blink throat />;
    case 'crouch':
      return (
        <g transform="rotate(8 24 0) scale(1.14 0.8)">
          <Seated eyes="open" look={[2.4, 1]} mouth="smile" />
        </g>
      );
    case 'jump':
      return <Jumping />;
    case 'land':
      return (
        <g transform="scale(1.22 0.72)">
          <Seated eyes="squeeze" mouth="small" arms="splay" />
        </g>
      );
    case 'eat':
      return <Seated eyes="open" look={[2.4, 0.6]} mouth="open" />;
    case 'happy':
      return (
        <>
          <Seated eyes="happy" mouth="grin" arms="up" />
          <g transform="translate(-27 -47)">
            <Sparkle />
          </g>
          <g transform="translate(36 -42) scale(0.8)">
            <Sparkle />
          </g>
        </>
      );
    case 'oops':
      return (
        <>
          <g transform="rotate(-7 -20 0)">
            <Seated eyes="wide" look={[-1.4, -2.4]} mouth="wobble" arms="out" />
          </g>
          <g transform="translate(-21 -47) rotate(-20)">
            <Droplet />
          </g>
        </>
      );
    case 'sleep':
      return (
        <g transform="rotate(5 22 0) scale(1.06 0.9)">
          <Seated eyes="closed" mouth="small" />
        </g>
      );
  }
}

export function Frog({ pose = 'sit', facing = 1 }: { pose?: FrogPose; facing?: 1 | -1 }) {
  return (
    <g>
      <g transform={facing < 0 ? 'scale(-1 1)' : undefined}>
        <g className={`art-frog art-frog-${pose}`}>
          <Figure pose={pose} />
        </g>
      </g>
      {/* outside the mirror so the letters never flip */}
      {pose === 'sleep' && (
        <g transform={`translate(${facing * 14 - (facing < 0 ? 22 : 0)} -46)`}>
          <Zzz />
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- Fly

export function Fly() {
  const line = '#1e293b';
  const wing = { fill: '#f0f9ff', fillOpacity: 0.9, stroke: C.water1, strokeWidth: 1.6 };
  return (
    <g className="art-fly">
      <g className="art-fly-wing art-fly-wing-l">
        <ellipse cx={-7.5} cy={-6.5} rx={6.5} ry={3.8} transform="rotate(35 -7.5 -6.5)" {...wing} />
      </g>
      <g className="art-fly-wing art-fly-wing-r">
        <ellipse cx={7.5} cy={-6.5} rx={6.5} ry={3.8} transform="rotate(-35 7.5 -6.5)" {...wing} />
      </g>
      <g stroke={line} strokeWidth={1.6} strokeLinecap="round" fill="none">
        <path d="M -3.5 7 L -5 10.5" />
        <path d="M 0 8 L 0 11.5" />
        <path d="M 3.5 7 L 5 10.5" />
      </g>
      <Blob fill="#475569" line={line} w={1.6}>
        <circle cx={0} cy={1.5} r={7.5} />
        <circle cx={-3.8} cy={-2.6} r={4.5} />
        <circle cx={3.8} cy={-2.6} r={4.5} />
      </Blob>
      {/* cheeky side-glance */}
      <circle cx={-3.8} cy={-2.6} r={3.7} fill="#fff" />
      <circle cx={3.8} cy={-2.6} r={3.7} fill="#fff" />
      <circle cx={-2.6} cy={-2.4} r={2} fill={C.ink} />
      <circle cx={5} cy={-2.4} r={2} fill={C.ink} />
      <circle cx={-3.2} cy={-3.1} r={0.8} fill="#fff" />
      <circle cx={4.4} cy={-3.1} r={0.8} fill="#fff" />
      <path d="M -2.6 4 Q 0 6.4 2.8 3.8" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" />
      <ellipse cx={1.6} cy={5.6} rx={1.4} ry={1.3} fill={C.tongue} />
    </g>
  );
}

// ---------------------------------------------------------------- Lily pad

export function LilyPad({ flower = false }: { flower?: boolean }) {
  // Ellipse 30 x 10 with a notch between 50 and 75 degrees (front right).
  const pad = 'M 0 1 L 7.8 9.7 A 30 10 0 1 1 19.3 7.7 Z';
  return (
    <g className="art-pad">
      <ellipse cx={0} cy={4} rx={34} ry={11} fill={C.water3} opacity={0.22} />
      <g transform="translate(0 3)">
        <Blob fill={C.padDark}>
          <path d={pad} />
        </Blob>
      </g>
      <path d={pad} fill={C.green} />
      <g stroke={C.shade} strokeWidth={1.6} strokeLinecap="round" fill="none">
        <path d="M 0 1 L -20 -5" />
        <path d="M 0 1 L 4 -8" />
        <path d="M 0 1 L 24 -3" />
        <path d="M 0 1 L -18 6" />
      </g>
      <ellipse cx={-12} cy={-4} rx={7} ry={2} fill={C.light} transform="rotate(-6 -12 -4)" />
      {flower && (
        <g transform="translate(-10 -1)">
          <g fill={C.pink} stroke={C.pinkDark} strokeWidth={1.6} strokeLinejoin="round">
            {[-62, -32, 32, 62].map((a) => (
              <path key={a} d="M 0 0 Q 4.5 -6 0 -13 Q -4.5 -6 0 0 Z" transform={`rotate(${a})`} />
            ))}
            <path d="M 0 0 Q 4.5 -7 0 -15 Q -4.5 -7 0 0 Z" />
          </g>
          <g fill="#fce7f3" stroke={C.pinkDark} strokeWidth={1.6} strokeLinejoin="round">
            {[-40, 40].map((a) => (
              <path key={a} d="M 0 1 Q 4 -4 0 -10 Q -4 -4 0 1 Z" transform={`rotate(${a})`} />
            ))}
          </g>
          <ellipse cx={0} cy={-2.5} rx={3} ry={2} fill={C.sun} stroke={C.goldShade} strokeWidth={1.2} />
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- Star

function starPoints(R: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const d = i % 2 ? r : R;
    return `${(d * Math.cos(a)).toFixed(2)},${(d * Math.sin(a)).toFixed(2)}`;
  });
}
const STAR = starPoints(10, 5.4);

export function Star({ filled = true }: { filled?: boolean }) {
  const pts = STAR.join(' ');
  if (!filled) {
    return (
      <g className="art-star art-star-empty">
        <polygon points={pts} fill="#9ca3af" stroke="#9ca3af" strokeWidth={5} strokeLinejoin="round" />
        <polygon points={pts} fill="#e5e7eb" stroke="#e5e7eb" strokeWidth={1} strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g className="art-star">
      <polygon points={pts} fill={C.goldDark} stroke={C.goldDark} strokeWidth={5} strokeLinejoin="round" />
      <polygon points={pts} fill={C.gold} stroke={C.gold} strokeWidth={1} strokeLinejoin="round" />
      {/* right half in the darker shade */}
      <polygon points={[...STAR.slice(0, 6), '0,0'].join(' ')} fill={C.goldShade} stroke={C.goldShade} strokeWidth={1} strokeLinejoin="round" />
      <ellipse cx={-3.6} cy={-3.6} rx={2.2} ry={1.2} transform="rotate(-40 -3.6 -3.6)" fill="#fde68a" />
      <circle cx={-2.4} cy={0} r={1.2} fill={C.ink} />
      <circle cx={2.4} cy={0} r={1.2} fill={C.ink} />
      <path d="M -1.8 2.4 Q 0 3.9 1.8 2.4" fill="none" stroke={C.ink} strokeWidth={1.2} strokeLinecap="round" />
    </g>
  );
}

// ---------------------------------------------------------------- Extras

export function Sparkle() {
  return (
    <g className="art-sparkle">
      <path d="M 0 -6 Q 1 -1 6 0 Q 1 1 0 6 Q -1 1 -6 0 Q -1 -1 0 -6 Z" fill={C.sun} stroke={C.goldShade} strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  );
}

export function Droplet() {
  return (
    <g className="art-droplet">
      <path d="M 0 -5.5 Q 3.8 -0.5 3.5 2 A 3.5 3.5 0 0 1 -3.5 2 Q -3.8 -0.5 0 -5.5 Z" fill={C.water1} stroke={C.water3} strokeWidth={1.5} strokeLinejoin="round" />
      <ellipse cx={-1.2} cy={1.2} rx={0.9} ry={1.4} fill="#fff" />
    </g>
  );
}

export function Zzz() {
  const z = (s: number) => `M 0 0 h ${s} l ${-s} ${s} h ${s}`;
  const zs: [number, number, number][] = [
    [0, -5, 5],
    [6, -14, 6],
    [13, -25, 7.5],
  ];
  return (
    <g className="art-zzz" fill="none" stroke="#6366f1" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      {zs.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path className="art-zzz-z" style={{ animationDelay: `${i * 0.6}s` }} d={z(s)} />
        </g>
      ))}
    </g>
  );
}

export function Splash() {
  const ring = { fill: 'none', stroke: '#f0f9ff', strokeLinecap: 'round' as const };
  return (
    <g className="art-splash">
      <ellipse className="art-splash-ring" cx={0} cy={0} rx={24} ry={6.5} strokeWidth={2.5} {...ring} />
      <ellipse className="art-splash-ring art-splash-late" cx={0} cy={0} rx={14} ry={4} strokeWidth={2.5} {...ring} />
      {[
        [-13, -10, -25],
        [0, -16, 0],
        [13, -10, 25],
      ].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <g className="art-splash-drop">
            <Droplet />
          </g>
        </g>
      ))}
    </g>
  );
}

export function Shadow({ width = 44 }: { width?: number }) {
  return <ellipse className="art-shadow" cx={0} cy={0} rx={width / 2} ry={width / 9} fill="#0c4a6e" opacity={0.18} />;
}

// ---------------------------------------------------------------- Backdrop

/** Smooth closed hill shape through (x, top) points, down to the water at y. */
function hillPath(pts: [number, number][], y: number) {
  let d = `M ${pts[0][0]} ${y} L ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
  }
  return `${d} L ${pts[pts.length - 1][0]} ${y} Z`;
}

/** Hill heights across the width: low in the middle, higher at the edges. */
function hills(W: number, Y: number, mid: number, edge: number, phase: number): [number, number][] {
  const n = Math.max(5, Math.round(W / 70));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const e = Math.pow(Math.abs(2 * t - 1), 3);
    const wave = 0.5 + 0.5 * Math.sin(t * 11 + phase);
    return [(-0.04 + t * 1.08) * W, Y - (mid + (edge - mid) * e + 5 * wave)];
  });
}

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="art-cloud">
        <Blob fill="#fff" line="#bae6fd">
          <circle cx={-12} cy={2} r={8} />
          <circle cx={0} cy={-3} r={11} />
          <circle cx={13} cy={1} r={9} />
          <rect x={-20} y={2} width={41} height={8} rx={4} />
        </Blob>
      </g>
    </g>
  );
}

function Blade({ x, h, lean, w = 3.2, dark }: { x: number; h: number; lean: number; w?: number; dark?: boolean }) {
  const tx = x + lean;
  return (
    <path
      d={`M ${x - w} 0 Q ${x - w * 0.4} ${-h * 0.55} ${tx} ${-h} Q ${x + w * 0.9} ${-h * 0.5} ${x + w} 0 Z`}
      fill={dark ? C.reedDark : C.reed}
      stroke={C.reedDark}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  );
}

function Cattail({ x, h, lean }: { x: number; h: number; lean: number }) {
  const tx = x + lean;
  return (
    <g>
      <Limb d={`M ${x} 0 Q ${x} ${-h * 0.6} ${tx} ${-h}`} fill={C.reed} line={C.reedDark} w={2.4} />
      <path d={`M ${tx} ${-h - 18} l 0.6 -8`} stroke={C.reedDark} strokeWidth={2} strokeLinecap="round" />
      <rect x={tx - 4.5} y={-h - 20} width={9} height={22} rx={4.5} fill={C.cattail} stroke={C.cattailDark} strokeWidth={2} />
      <rect x={tx - 2.4} y={-h - 17} width={2.2} height={12} rx={1.1} fill="#b45309" />
    </g>
  );
}

/** Reeds and cattails standing on y=0, ~40 wide, `h` tall; drawn for the left edge. */
function Reeds({ h, cattails }: { h: number; cattails: number }) {
  return (
    <g className="art-reeds">
      <Blade x={30} h={h * 0.5} lean={8} dark />
      <Blade x={6} h={h * 0.7} lean={-2} dark />
      {cattails > 1 && <Cattail x={22} h={h * 0.78} lean={4} />}
      <Cattail x={12} h={h - 22} lean={-1} />
      <Blade x={17} h={h * 0.62} lean={14} />
      <Blade x={2} h={h * 0.48} lean={6} />
      <Blade x={26} h={h * 0.36} lean={10} />
    </g>
  );
}

export function Backdrop({ width: W, height: H, waterY: Y }: { width: number; height: number; waterY: number }) {
  const id = useId().replace(/:/g, '');
  const top = Math.max(0, Y - 110); // free sky above the arc band
  const sunR = Math.max(13, Math.min(19, top * 0.38));
  const cloudY = Math.max(14, Math.min(34, top / 2 + 4));
  const cloudS = Math.max(0.5, Math.min(1.4, top / 55));
  const reedH = Math.min(H - Y + 95, H - 10);

  // Ripples only below the label band, sparse rows.
  const ripples: [number, number, number][] = [];
  for (let y = Y + 58, row = 0; y < H - 8; y += 22, row++) {
    for (let x = 70 + (row % 2) * 80; x < W - 60; x += 170) ripples.push([x + ((x * 7) % 31), y, 14 + ((x + row * 13) % 10)]);
  }

  return (
    <g className="art-backdrop">
      <defs>
        <linearGradient id={`${id}sky`} x1={0} y1={0} x2={0} y2={1}>
          <stop offset={0} stopColor="#d4eefc" />
          <stop offset={0.5} stopColor="#e0f2fe" />
          <stop offset={1} stopColor="#f0f9ff" />
        </linearGradient>
        <linearGradient id={`${id}water`} gradientUnits="userSpaceOnUse" x1={0} y1={Y} x2={0} y2={H}>
          <stop offset={0} stopColor="#bae6fd" />
          <stop offset={Math.min(0.9, 50 / (H - Y))} stopColor={C.water1} />
          <stop offset={1} stopColor={C.water2} />
        </linearGradient>
      </defs>

      <rect x={0} y={0} width={W} height={Y + 1} fill={`url(#${id}sky)`} />

      <g className="art-sun">
        <circle className="art-sun-halo" cx={sunR + 12} cy={sunR + 8} r={sunR * 1.55} fill={C.sun} opacity={0.3} />
        <circle cx={sunR + 12} cy={sunR + 8} r={sunR} fill={C.sun} stroke={C.sunDark} strokeWidth={2} />
        <g transform={`translate(${sunR + 12} ${sunR + 8}) scale(${sunR / 18})`} fill="none" stroke={C.goldDark} strokeWidth={2} strokeLinecap="round">
          <path d="M -7 -2 q 2.5 -3 5 0" />
          <path d="M 2 -2 q 2.5 -3 5 0" />
          <path d="M -5 5 q 5 4.5 10 0" />
        </g>
      </g>
      <Cloud x={W * 0.42} y={cloudY} s={cloudS} />
      <Cloud x={W * 0.78} y={cloudY + 8 * cloudS} s={cloudS * 0.75} />

      <path d={hillPath(hills(W, Y, 16, 58, 0.5), Y + 1)} fill="#d3f2de" />
      <path d={hillPath(hills(W, Y, 6, 30, 2.6), Y + 1)} fill="#bbebc9" />

      <rect x={0} y={Y} width={W} height={H - Y} fill={`url(#${id}water)`} />
      <rect x={0} y={Y} width={W} height={3} fill="#e0f2fe" opacity={0.8} />
      <g fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round">
        {ripples.map(([x, y, l], i) => (
          <path
            key={i}
            className="art-ripple"
            style={{ animationDelay: `${-(i % 5) * 1.1}s` }}
            d={`M ${x - l / 2} ${y} q ${l / 4} -2.6 ${l / 2} 0 t ${l / 2} 0`}
          />
        ))}
      </g>

      <g transform={`translate(0 ${H + 2})`}>
        <Reeds h={reedH} cattails={2} />
      </g>
      <g transform={`translate(${W} ${H + 2}) scale(-1 1)`}>
        <Reeds h={reedH * 0.88} cattails={1} />
      </g>
    </g>
  );
}
