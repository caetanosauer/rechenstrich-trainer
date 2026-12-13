import { fmtDelta } from '../core/strategy';

export interface LineJump {
  /** Signed size: negative = backward (left). */
  delta: number;
  /** Text above the arc. Default: signed size. null hides it. */
  label?: string | null;
  /** Text below the landing point. Default: the number. null hides it, '?' draws a box. */
  landing?: string | null;
  flash?: boolean;
  /** Animate the arc being drawn. */
  draw?: boolean;
}

interface Props {
  start: number;
  jumps: LineJump[];
  /** Extra invisible values that keep the scale stable while jumps are added. */
  domain?: number[];
  /** Position (0..1) of the start number when the line is otherwise empty. */
  startAt?: number;
  /** Text for the bracket that joins all jumps into the one "real" jump. */
  total?: string | null;
  /** Colour backward and forward jumps differently (scaffold). */
  colorDirs?: boolean;
  /** viewBox width; smaller values make everything look bigger. */
  width?: number;
  /** Tap zones left/right of the current number to choose a direction. */
  onPick?: (dir: 1 | -1) => void;
  /** Only as tall as the arcs need (worksheets, matching). */
  tight?: boolean;
  className?: string;
}

const LINE_Y = 118;
const PAD = 44;

/**
 * Empty number line: no fixed scale, only roughly in proportion.
 * Every gap gets a minimum share so that tiny jumps stay visible.
 */
export function layout(values: number[], x0: number, x1: number, startAt = 0.5): Map<number, number> {
  const pts = [...new Set(values)].sort((a, b) => a - b);
  const pos = new Map<number, number>();
  if (pts.length === 1) {
    pos.set(pts[0], x0 + (x1 - x0) * startAt);
    return pos;
  }
  const range = pts[pts.length - 1] - pts[0];
  const extra = Math.max(1, range * 0.1);
  let cum = 0;
  const cums = pts.map((p, i) => (i === 0 ? 0 : (cum += p - pts[i - 1] + extra)));
  pts.forEach((p, i) => pos.set(p, x0 + ((x1 - x0) * cums[i]) / cum));
  return pos;
}

export function Rechenstrich({ start, jumps, domain = [], startAt, total, colorDirs, width = 600, onPick, tight, className }: Props) {
  const points = [start];
  for (const j of jumps) points.push(points[points.length - 1] + j.delta);
  const pos = layout([...points, ...domain], PAD, width - PAD, startAt);
  const x = (v: number) => pos.get(v)!;

  // Arc heights: wide jumps are higher; a small jump tucked under a big one stays low.
  const spans = jumps.map((_, i) => [Math.min(x(points[i]), x(points[i + 1])), Math.max(x(points[i]), x(points[i + 1]))]);
  const heights = spans.map(([l, r]) => Math.min(58, Math.max(16, 12 + 0.2 * (r - l))));
  // A big arc over a small one rises more steeply, so the labels do not collide.
  const insets = spans.map(() => 0.12);
  const shifts = spans.map(() => 0);
  spans.forEach(([l, r], i) => {
    spans.forEach(([ol, or], o) => {
      if (o !== i && ol <= l && or >= r && or - ol > r - l) {
        heights[i] = Math.min(heights[i], 20);
        heights[o] = Math.max(heights[o], 92);
        insets[o] = 0.07;
        shifts[i] = 12 * Math.sign(ol + or - l - r);
      }
    });
  });

  const Y = tight ? Math.max(40, ...heights) + 30 : LINE_Y;
  const height = Y + (total ? 78 : 42);
  const cur = points[points.length - 1];

  return (
    <svg
      className={`rs ${className ?? ''}`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Rechenstrich: ${start} ${jumps.map((j) => fmtDelta(j.delta)).join(' ')}`}
    >
      {onPick && (
        <g className="rs-pick">
          <rect x={0} y={0} width={x(cur)} height={height} onClick={() => onPick(-1)} />
          <rect x={x(cur)} y={0} width={width - x(cur)} height={height} onClick={() => onPick(1)} />
          <path d={arcPath(x(cur), x(cur) - 80, 34, Y)} className="rs-ghost" />
          <path d={arcPath(x(cur), x(cur) + 80, 34, Y)} className="rs-ghost" />
          <text x={x(cur) - 46} y={Y - 44} textAnchor="middle" className="rs-ghost-text">← zurück</text>
          <text x={x(cur) + 46} y={Y - 44} textAnchor="middle" className="rs-ghost-text">vor →</text>
        </g>
      )}
      <line x1={PAD - 26} y1={Y} x2={width - PAD + 26} y2={Y} className="rs-line" />

      {jumps.map((j, i) => {
        const x1 = x(points[i]);
        const x2 = x(points[i + 1]);
        const h = heights[i];
        const dir = colorDirs ? (j.delta < 0 ? 'rs-back' : 'rs-fwd') : '';
        const label = j.label === undefined ? fmtDelta(j.delta) : j.label;
        const angle = (Math.atan2(1.33 * h, insets[i] * (x2 - x1)) * 180) / Math.PI;
        return (
          <g key={i} className={`rs-jump ${dir} ${j.flash ? 'rs-flash' : ''} ${j.draw ? 'rs-draw' : ''}`}>
            <path d={arcPath(x1, x2, h, Y, insets[i])} pathLength={1} className="rs-arc" />
            <polygon points="0,0 -12,-5 -12,5" transform={`translate(${x2} ${Y}) rotate(${angle})`} className="rs-head" />
            {label !== null && (
              <text x={(x1 + x2) / 2 + shifts[i]} y={Y - h - 7} textAnchor="middle" className="rs-size">
                {label}
              </text>
            )}
          </g>
        );
      })}

      {points.map((p, i) => {
        const text = i === 0 ? String(start) : jumps[i - 1].landing === undefined ? String(p) : jumps[i - 1].landing;
        const flash = i > 0 && jumps[i - 1].flash;
        return (
          <g key={i} className={flash ? 'rs-flash' : ''}>
            <line x1={x(p)} y1={Y - 7} x2={x(p)} y2={Y + 7} className="rs-tick" />
            {text === '?' ? (
              <rect x={x(p) - 17} y={Y + 11} width={34} height={26} rx={5} className="rs-box" />
            ) : (
              text !== null && (
                <text x={x(p)} y={Y + 31} textAnchor="middle" className="rs-num">
                  {text}
                </text>
              )
            )}
          </g>
        );
      })}

      {total && jumps.length > 0 && (
        <g className="rs-total">
          <path d={bracketPath(x(start), x(cur), Y + 48)} />
          <polygon
            points="0,0 -11,-5 -11,5"
            transform={`translate(${x(cur)} ${Y + 48}) rotate(${x(cur) < x(start) ? 180 : 0})`}
          />
          <text x={(x(start) + x(cur)) / 2} y={Y + 70} textAnchor="middle">
            {total}
          </text>
        </g>
      )}
    </svg>
  );
}

function arcPath(x1: number, x2: number, h: number, y: number, inset = 0.12) {
  const dx = x2 - x1;
  const cy = y - 1.33 * h;
  return `M ${x1} ${y} C ${x1 + inset * dx} ${cy}, ${x2 - inset * dx} ${cy}, ${x2} ${y}`;
}

function bracketPath(x1: number, x2: number, y: number) {
  return `M ${x1} ${y - 6} V ${y + 6} M ${x1} ${y} H ${x2}`;
}
