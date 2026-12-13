/**
 * The 20 pond animals, in the order they are collected, with their SVG art.
 *
 * Exports:
 * - `ANIMALS: Tier[]` – `{ name, Art }`; animal number i is `ANIMALS[i % ANIMALS.length]` (see `animalAt`).
 * - `animalAt(i)` – the animal for collection number i (wraps after 20).
 * - `TierArt({ index })` – the art as an SVG `<g>`, drawn in a 100×100 box centred on 0,0
 *   (`viewBox="-50 -50 100 100"`); standing animals touch the ground near y = 45.
 * - `AnimalIcon({ index, size = 40, silhouette = false, className })` – one animal as a standalone `<svg>`.
 *   `silhouette` draws it as a dark shape (for "who comes next?").
 */
import { useId, type ReactElement } from 'react';
import './teich.css';

export interface Tier {
  name: string;
  Art: () => ReactElement;
}

const INK = '#1f2937';

/** Big cartoon eye: white, dark pupil looking a little forward, small highlight. */
function Eye({ x, y, r = 6, line, look = 0.25 }: { x: number; y: number; r?: number; line: string; look?: number }) {
  const px = x + look * r;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={line} />
      <circle cx={px} cy={y + 0.1 * r} r={r * 0.58} fill={INK} stroke="none" />
      <circle cx={px + r * 0.22} cy={y - r * 0.2} r={r * 0.22} fill="#fff" stroke="none" />
    </g>
  );
}

/** Zigzag outline along an ellipse arc (hedgehog spikes). */
function spikes(cx: number, cy: number, rx: number, ry: number, n: number, len: number, a0: number, a1: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 2 * n; i++) {
    const t = a0 + ((a1 - a0) * i) / (2 * n);
    const k = i % 2 ? 1 + len : 1;
    pts.push(`${(cx + Math.cos(t) * rx * k).toFixed(1)} ${(cy + Math.sin(t) * ry * k).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

function Fisch() {
  const b = '#fb923c', s = '#ea580c', l = '#c2410c', h = '#fed7aa';
  return (
    <g>
      <path d="M -20 0 L -45 -19 Q -36 0 -45 19 Z" fill={s} stroke={l} />
      <path d="M -6 -17 Q 4 -34 20 -16 Z" fill={s} stroke={l} />
      <ellipse cx="4" cy="0" rx="30" ry="21" fill={b} stroke={l} />
      <path d="M -22 8 Q 4 26 31 6 Q 6 15 -22 8 Z" fill={s} stroke="none" />
      <ellipse cx="-5" cy="-10" rx="10" ry="4" fill={h} stroke="none" />
      <path d="M 15 -11 Q 9 0 15 11" fill="none" stroke={l} />
      <path d="M -2 6 Q 12 6 8 17 Q -1 14 -2 6 Z" fill={s} stroke={l} />
      <Eye x={22} y={-5} r={7.5} line={l} />
      <path d="M 29 8 Q 32 10 34 7" fill="none" stroke={l} />
    </g>
  );
}

function Ente() {
  const b = '#eadbc4', s = '#c9b291', l = '#8b6f4e', h = '#f7efe3';
  const g = '#16a34a', gl = '#14532d';
  return (
    <g>
      <path d="M -30 4 L -46 -12 Q -40 6 -33 13 Z" fill={s} stroke={l} />
      <path d="M -38 8 Q -38 -8 -18 -8 L 12 -6 Q 33 -4 33 10 Q 31 26 4 26 L -22 26 Q -38 24 -38 8 Z" fill={b} stroke={l} />
      <path d="M 13 -6 Q 33 -4 33 10 Q 31 21 19 25 Q 9 10 13 -6 Z" fill="#b45309" stroke="#7c2d12" />
      <path d="M -29 4 Q -8 -8 14 5 Q -4 17 -29 11 Z" fill={s} stroke={l} />
      <path d="M -6 3 Q 2 1 9 5 Q 2 9 -5 9 Z" fill="#3b82f6" stroke="none" />
      <ellipse cx="-17" cy="-2" rx="8" ry="3" fill={h} stroke="none" />
      <path d="M 13 -2 L 15 -22 L 29 -22 L 31 -2 Z" fill={g} stroke={gl} />
      <path d="M 14 -7 L 30 -7" stroke="#fff" strokeWidth="4" />
      <circle cx="22" cy="-25" r="14" fill={g} stroke={gl} />
      <ellipse cx="16" cy="-32" rx="5" ry="3" fill="#4ade80" stroke="none" />
      <path d="M 33 -26 Q 49 -27 50 -20 Q 47 -14 33 -17 Z" fill="#fbbf24" stroke="#b45309" />
      <Eye x={25} y={-28} r={5.5} line={gl} />
    </g>
  );
}

function Schnecke() {
  const b = '#fde68a', l = '#ca8a04';
  const sb = '#fb923c', ss = '#ea580c', sl = '#c2410c';
  return (
    <g>
      <path d="M -44 32 Q -44 22 -32 22 L 30 22 Q 38 22 38 32 Z" fill={b} stroke={l} />
      <path d="M 26 -6 L 22 -26" stroke={l} strokeWidth="3" />
      <path d="M 37 -6 L 41 -24" stroke={l} strokeWidth="3" />
      <path d="M 18 30 L 20 2 Q 22 -10 32 -10 Q 44 -10 44 4 L 43 30 Z" fill={b} stroke={l} />
      <Eye x={21} y={-29} r={5.5} line={l} />
      <Eye x={42} y={-27} r={5.5} line={l} />
      <path d="M 30 6 Q 35 11 40 6" fill="none" stroke={l} />
      <circle cx="40" cy="0" r="2.5" fill="#fda4af" stroke="none" />
      <circle cx="-8" cy="-2" r="25" fill={sb} stroke={sl} />
      <path d="M -32 4 Q -8 32 16 4 Q -8 20 -32 4 Z" fill={ss} stroke="none" />
      <path
        d="M -8 -2 m -3 0 a 3 3 0 1 1 6 0 a 7 7 0 1 1 -14 0 a 11 11 0 1 1 22 0 a 15 15 0 1 1 -30 0"
        fill="none"
        stroke={sl}
        strokeWidth="3"
      />
      <ellipse cx="-18" cy="-17" rx="6" ry="3" fill="#fed7aa" stroke="none" transform="rotate(-30 -18 -17)" />
    </g>
  );
}

function Marienkaefer() {
  const b = '#ef4444', s = '#dc2626', l = '#991b1b', h = '#fca5a5';
  const legs = [-6, 8, 22];
  return (
    <g>
      {legs.map((y) => (
        <g key={y}>
          <path d={`M -26 ${y} L -40 ${y + 4}`} stroke={INK} strokeWidth="4" />
          <path d={`M 26 ${y} L 40 ${y + 4}`} stroke={INK} strokeWidth="4" />
        </g>
      ))}
      <path d="M -6 -34 Q -10 -46 -18 -46" fill="none" stroke={INK} strokeWidth="2.5" />
      <path d="M 6 -34 Q 10 -46 18 -46" fill="none" stroke={INK} strokeWidth="2.5" />
      <circle cx="-18" cy="-46" r="3" fill={INK} stroke="none" />
      <circle cx="18" cy="-46" r="3" fill={INK} stroke="none" />
      <circle cx="0" cy="8" r="31" fill={b} stroke={l} />
      <path d="M -29 16 Q 0 48 29 16 Q 0 36 -29 16 Z" fill={s} stroke="none" />
      <path d="M 0 -18 L 0 39" stroke={l} strokeWidth="2.5" />
      {[
        [-15, -2, 6.5],
        [15, -2, 6.5],
        [-19, 17, 5.5],
        [19, 17, 5.5],
        [-8, 29, 4.5],
        [8, 29, 4.5],
      ].map(([x, y, r]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={INK} stroke="none" />
      ))}
      <ellipse cx="-12" cy="-12" rx="5" ry="2.5" fill={h} stroke="none" transform="rotate(-30 -12 -12)" />
      <circle cx="0" cy="-24" r="14" fill={INK} stroke="#111827" />
      <Eye x={-6} y={-27} r={5.5} line="#111827" look={0} />
      <Eye x={6} y={-27} r={5.5} line="#111827" look={0} />
      <path d="M -4 -18 Q 0 -15 4 -18" fill="none" stroke="#fff" />
    </g>
  );
}

function SchmetterlingFluegel() {
  return (
    <g>
      <path d="M -3 -6 Q -18 -44 -42 -32 Q -52 -12 -36 0 Q -18 6 -3 0 Z" fill="#c084fc" stroke="#7e22ce" />
      <path d="M -3 2 Q -30 2 -36 20 Q -34 38 -16 33 Q -3 25 -3 8 Z" fill="#f472b6" stroke="#be185d" />
      <path d="M -40 -6 Q -30 4 -6 -1 Q -20 4 -36 0 Z" fill="#a855f7" stroke="none" />
      <circle cx="-28" cy="-17" r="7" fill="#fde047" stroke="#ca8a04" />
      <circle cx="-20" cy="20" r="5" fill="#fde047" stroke="#ca8a04" />
      <ellipse cx="-22" cy="-30" rx="6" ry="2.5" fill="#e9d5ff" stroke="none" transform="rotate(-15 -22 -30)" />
    </g>
  );
}

function Schmetterling() {
  return (
    <g>
      <g className="tier-fluegel-l">
        <SchmetterlingFluegel />
      </g>
      <g className="tier-fluegel-r">
        <g transform="scale(-1 1)">
          <SchmetterlingFluegel />
        </g>
      </g>
      <path d="M -3 -26 Q -8 -38 -15 -41" fill="none" stroke="#3b0764" strokeWidth="2.5" />
      <path d="M 3 -26 Q 8 -38 15 -41" fill="none" stroke="#3b0764" strokeWidth="2.5" />
      <circle cx="-15" cy="-41" r="3" fill="#7e22ce" stroke="none" />
      <circle cx="15" cy="-41" r="3" fill="#7e22ce" stroke="none" />
      <rect x="-5" y="-14" width="10" height="44" rx="5" fill="#7e22ce" stroke="#3b0764" />
      <circle cx="0" cy="-18" r="10.5" fill="#7e22ce" stroke="#3b0764" />
      <Eye x={-4} y={-20} r={4.5} line="#3b0764" look={0} />
      <Eye x={4} y={-20} r={4.5} line="#3b0764" look={0} />
      <path d="M -3 -13 Q 0 -10.5 3 -13" fill="none" stroke="#fff" strokeWidth="1.5" />
    </g>
  );
}

function Libelle() {
  const b = '#06b6d4', l = '#155e75', h = '#a5f3fc';
  const wing = { fill: '#e0f2fe', fillOpacity: 0.85, stroke: '#38bdf8' };
  return (
    <g>
      <g className="tier-fluegel-o">
        <ellipse cx="0" cy="-22" rx="8" ry="23" transform="rotate(-18 0 -2)" {...wing} />
        <ellipse cx="10" cy="-22" rx="8" ry="23" transform="rotate(16 10 -2)" {...wing} />
      </g>
      <g className="tier-fluegel-u">
        <ellipse cx="0" cy="22" rx="8" ry="23" transform="rotate(18 0 2)" {...wing} />
        <ellipse cx="10" cy="22" rx="8" ry="23" transform="rotate(-16 10 2)" {...wing} />
      </g>
      <path d="M -46 -3 L 0 -5 L 0 5 L -46 3 Q -49 0 -46 -3 Z" fill={b} stroke={l} />
      <path d="M -34 -4 L -34 4 M -22 -4.5 L -22 4.5 M -10 -5 L -10 5" stroke={l} />
      <ellipse cx="8" cy="0" rx="12" ry="8" fill={b} stroke={l} />
      <ellipse cx="5" cy="-3" rx="5" ry="2" fill={h} stroke="none" />
      <circle cx="26" cy="0" r="10" fill={b} stroke={l} />
      <Eye x={28} y={-8} r={7} line={l} />
      <Eye x={28} y={8} r={7} line={l} />
    </g>
  );
}

function Schildkroete() {
  const b = '#10b981', s = '#059669', l = '#065f46', h = '#6ee7b7', p = '#34d399';
  const k = '#bef264', kl = '#4d7c0f';
  return (
    <g>
      <path d="M -36 14 L -47 19 L -34 21 Z" fill={k} stroke={kl} />
      <path d="M -27 14 L -30 30 Q -22 34 -15 30 L -13 14 Z" fill={k} stroke={kl} />
      <path d="M 12 14 L 10 30 Q 18 34 25 30 L 25 14 Z" fill={k} stroke={kl} />
      <path d="M 22 16 Q 28 2 34 -2 L 42 6 L 34 18 Z" fill={k} stroke={kl} />
      <circle cx="40" cy="-7" r="12" fill={k} stroke={kl} />
      <Eye x={42} y={-11} r={5.5} line={kl} />
      <path d="M 40 0 Q 45 3 50 -2" fill="none" stroke={kl} />
      <path d="M -38 16 Q -38 -26 -2 -27 Q 34 -26 34 16 Z" fill={b} stroke={l} />
      <path d="M -12 -14 L 6 -14 L 13 0 L 6 12 L -12 12 L -19 0 Z" fill={p} stroke={l} />
      <path d="M -24 -8 L -19 0 L -12 12 L -32 12 Q -32 -2 -24 -8 Z" fill={p} stroke={l} />
      <path d="M 18 -8 L 13 0 L 6 12 L 28 12 Q 28 -2 18 -8 Z" fill={p} stroke={l} />
      <ellipse cx="-16" cy="-17" rx="8" ry="3.5" fill={h} stroke="none" transform="rotate(-18 -16 -17)" />
      <path d="M -41 16 L 37 16 Q 37 23 31 23 L -35 23 Q -41 23 -41 16 Z" fill={s} stroke={l} />
    </g>
  );
}

function Biene() {
  const b = '#facc15', l = '#a16207', h = '#fef08a';
  const wing = { fill: '#f0f9ff', fillOpacity: 0.9, stroke: '#7dd3fc' };
  return (
    <g>
      <path d="M -14 25 L -16 33 M -4 26 L -4 34 M 6 25 L 8 33" stroke={INK} strokeWidth="3" />
      <path d="M -31 4 L -42 8 L -31 12 Z" fill={INK} stroke={INK} />
      <ellipse cx="-6" cy="6" rx="26" ry="20" fill={b} stroke="none" />
      <path d="M -16 -12.5 Q -12 -14 -8 -14 L -8 26 Q -12 26 -16 24.5 Z" fill={INK} stroke="none" />
      <path d="M 0 -13.5 Q 4 -13 7 -11.3 L 7 23.3 Q 4 24.5 0 25.5 Z" fill={INK} stroke="none" />
      <ellipse cx="-24" cy="0" rx="4" ry="2.5" fill={h} stroke="none" />
      <ellipse cx="-6" cy="6" rx="26" ry="20" fill="none" stroke={l} />
      <path d="M 18 -17 Q 15 -30 9 -33" fill="none" stroke={INK} strokeWidth="2.5" />
      <path d="M 27 -17 Q 31 -30 37 -31" fill="none" stroke={INK} strokeWidth="2.5" />
      <circle cx="9" cy="-33" r="3" fill={INK} stroke="none" />
      <circle cx="37" cy="-31" r="3" fill={INK} stroke="none" />
      <circle cx="22" cy="-3" r="15" fill={b} stroke={l} />
      <Eye x={26} y={-6} r={6.5} line={l} />
      <path d="M 23 5 Q 28 9 33 4" fill="none" stroke={l} />
      <circle cx="33" cy="0" r="2.5" fill="#fca5a5" stroke="none" />
      <g className="tier-fluegel-o">
        <ellipse cx="-14" cy="-22" rx="10" ry="16" transform="rotate(-25 -14 -22)" {...wing} />
        <ellipse cx="1" cy="-24" rx="9" ry="14" transform="rotate(15 1 -24)" {...wing} />
      </g>
    </g>
  );
}

function Igel() {
  const b = '#b07a3a', s = '#854d0e', l = '#713f12';
  const f = '#fde68a', fl = '#b45309';
  return (
    <g>
      <ellipse cx="-22" cy="26" rx="7" ry="4" fill="#fcd34d" stroke={fl} />
      <ellipse cx="16" cy="26" rx="7" ry="4" fill="#fcd34d" stroke={fl} />
      <path d={spikes(-8, 24, 36, 34, 11, 0.24, Math.PI, 2 * Math.PI - 0.5)} fill={s} stroke={l} />
      <path d="M -40 24 Q -40 -4 -10 -6 Q 14 -6 20 10 L 20 24 Z" fill={b} stroke="none" />
      <path d="M -30 8 L -24 2 M -18 -2 L -12 -6 M -24 16 L -18 10 M -6 4 L 0 -2 M -12 16 L -6 10" stroke={l} strokeWidth="2.5" />
      <circle cx="16" cy="-1" r="5" fill={f} stroke={fl} />
      <path d="M 8 24 Q 6 -2 24 -3 Q 36 -2 48 13 Q 50 21 42 24 Z" fill={f} stroke={fl} />
      <circle cx="47" cy="14" r="4" fill={INK} stroke="none" />
      <Eye x={27} y={6} r={5.5} line={fl} />
      <circle cx="34" cy="16" r="3" fill="#fda4af" stroke="none" />
      <path d="M 36 20 Q 40 22 43 20" fill="none" stroke={fl} />
    </g>
  );
}

function HasenOhr({ flip }: { flip?: boolean }) {
  const b = '#e5c9a8', l = '#8b5e34';
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <path d="M -15 -20 Q -27 -48 -16 -50 Q -5 -49 -6 -22 Z" fill={b} stroke={l} />
      <path d="M -14 -25 Q -20 -44 -15 -45 Q -10 -44 -10 -26 Z" fill="#f9a8d4" stroke="none" />
    </g>
  );
}

function Hase() {
  const b = '#e5c9a8', s = '#c9a27e', l = '#8b5e34', w = '#fdf6ec';
  return (
    <g>
      <HasenOhr />
      <HasenOhr flip />
      <ellipse cx="0" cy="24" rx="26" ry="21" fill={b} stroke={l} />
      <path d="M -24 30 Q 0 52 24 30 Q 0 42 -24 30 Z" fill={s} stroke="none" />
      <ellipse cx="0" cy="27" rx="14" ry="14" fill={w} stroke="none" />
      <ellipse cx="-14" cy="44" rx="10" ry="5" fill={b} stroke={l} />
      <ellipse cx="14" cy="44" rx="10" ry="5" fill={b} stroke={l} />
      <ellipse cx="-8" cy="20" rx="5" ry="4" fill={b} stroke={l} />
      <ellipse cx="8" cy="20" rx="5" ry="4" fill={b} stroke={l} />
      <circle cx="0" cy="-8" r="20" fill={b} stroke={l} />
      <ellipse cx="0" cy="1" rx="11" ry="7" fill={w} stroke="none" />
      <Eye x={-8} y={-12} r={5.5} line={l} look={0} />
      <Eye x={8} y={-12} r={5.5} line={l} look={0} />
      <path d="M -3.5 -3 L 3.5 -3 L 0 1 Z" fill="#f9a8d4" stroke="#ec4899" strokeWidth="1.5" />
      <path d="M 0 1 Q -3 5 -6 3 M 0 1 Q 3 5 6 3" fill="none" stroke={l} strokeWidth="1.5" />
      <rect x="-2.5" y="4" width="5" height="4" rx="1" fill="#fff" stroke={l} strokeWidth="1" />
      <path d="M -11 0 L -23 -2 M -11 3 L -23 6 M 11 0 L 23 -2 M 11 3 L 23 6" stroke={l} strokeWidth="1.5" />
      <circle cx="-13" cy="-4" r="2.5" fill="#fbcfe8" stroke="none" />
      <circle cx="13" cy="-4" r="2.5" fill="#fbcfe8" stroke="none" />
    </g>
  );
}

function KrebsSeite() {
  const b = '#f87171', l = '#b91c1c';
  return (
    <g>
      {['M -18 12 L -34 16 L -40 26', 'M -17 18 L -31 26 L -34 36', 'M -13 23 L -23 33 L -25 42'].map((d) => (
        <g key={d}>
          <path d={d} fill="none" stroke={l} strokeWidth="6" />
          <path d={d} fill="none" stroke={b} strokeWidth="2.5" />
        </g>
      ))}
      <path d="M -16 0 Q -30 -4 -31 -17" fill="none" stroke={l} strokeWidth="7" />
      <path d="M -16 0 Q -30 -4 -31 -17" fill="none" stroke={b} strokeWidth="3.5" />
      <path d="M -29 -15 Q -47 -15 -45 -32 Q -43 -44 -31 -42 L -33 -31 L -24 -34 Q -22 -18 -29 -15 Z" fill={b} stroke={l} />
      <ellipse cx="-38" cy="-30" rx="3" ry="5" fill="#fecaca" stroke="none" transform="rotate(20 -38 -30)" />
    </g>
  );
}

function Krebs() {
  const b = '#f87171', s = '#ef4444', l = '#b91c1c', h = '#fecaca';
  return (
    <g>
      <KrebsSeite />
      <g transform="scale(-1 1)">
        <KrebsSeite />
      </g>
      <path d="M -7 -4 L -9 -17 M 7 -4 L 9 -17" stroke={l} strokeWidth="3" />
      <ellipse cx="0" cy="10" rx="25" ry="17" fill={b} stroke={l} />
      <path d="M -23 15 Q 0 34 23 15 Q 0 24 -23 15 Z" fill={s} stroke="none" />
      <ellipse cx="-10" cy="1" rx="7" ry="3" fill={h} stroke="none" />
      <Eye x={-9} y={-21} r={6.5} line={l} look={0} />
      <Eye x={9} y={-21} r={6.5} line={l} look={0} />
      <path d="M -7 13 Q 0 19 7 13" fill="none" stroke={l} />
    </g>
  );
}

function Eichhoernchen() {
  const b = '#f97316', s = '#ea580c', l = '#9a3412', h = '#fdba74', w = '#ffedd5';
  return (
    <g>
      <path
        d="M -2 34 Q -44 38 -45 4 Q -46 -28 -24 -42 Q -6 -50 2 -36 Q -14 -32 -18 -16 Q -20 2 -4 14 Z"
        fill={b}
        stroke={l}
      />
      <path d="M -36 6 Q -36 -22 -20 -34 Q -30 -16 -26 4 Q -22 20 -6 28 Q -30 28 -36 6 Z" fill={h} stroke="none" />
      <ellipse cx="6" cy="18" rx="18" ry="22" fill={b} stroke={l} />
      <ellipse cx="12" cy="22" rx="9" ry="14" fill={w} stroke="none" />
      <ellipse cx="14" cy="41" rx="10" ry="4.5" fill={s} stroke={l} />
      <path d="M 7 -22 L 5 -41 L 19 -27 Z" fill={b} stroke={l} />
      <circle cx="16" cy="-12" r="15" fill={b} stroke={l} />
      <ellipse cx="26" cy="-6" rx="8" ry="6" fill={w} stroke="none" />
      <circle cx="32" cy="-9" r="2.8" fill={INK} stroke="none" />
      <path d="M 26 -2 Q 29 0 32 -2" fill="none" stroke={l} strokeWidth="1.5" />
      <Eye x={19} y={-15} r={5.5} line={l} />
      <ellipse cx="22" cy="10" rx="6.5" ry="7.5" fill="#a16207" stroke="#713f12" />
      <path d="M 15.5 7 Q 22 0 28.5 7 Z" fill="#78350f" stroke="#713f12" />
      <ellipse cx="16" cy="13" rx="4" ry="3.5" fill={s} stroke={l} />
      <ellipse cx="28" cy="13" rx="4" ry="3.5" fill={s} stroke={l} />
    </g>
  );
}

function Schwan() {
  const l = '#94a3b8', s = '#e2e8f0';
  const neck = 'M -20 10 C -38 -6, -12 -18, -22 -34';
  return (
    <g>
      <path d={neck} fill="none" stroke={l} strokeWidth="15" />
      <path d={neck} fill="none" stroke="#fff" strokeWidth="11" />
      <path d="M -36 10 Q -36 27 -10 27 L 20 27 Q 40 25 45 6 L 48 -14 Q 32 -4 20 -4 Q 0 -8 -18 0 Q -36 0 -36 10 Z" fill="#fff" stroke={l} />
      <path d="M -12 6 Q 6 -14 42 -8 Q 36 16 6 19 Q -8 16 -12 6 Z" fill={s} stroke={l} />
      <path d="M 4 4 Q 18 -4 34 -4 M 10 12 Q 22 8 32 6" fill="none" stroke={l} />
      <circle cx="-23" cy="-36" r="10" fill="#fff" stroke={l} />
      <path d="M -31 -39 L -48 -32 L -31 -30 Z" fill="#fb923c" stroke="#c2410c" />
      <circle cx="-31" cy="-35.5" r="3" fill={INK} stroke="none" />
      <Eye x={-23} y={-38} r={4.5} line={l} look={-0.25} />
    </g>
  );
}

function Eisvogel() {
  const b = '#0ea5e9', s = '#0284c7', l = '#075985', h = '#7dd3fc';
  const o = '#fb923c', ol = '#c2410c';
  return (
    <g>
      <path d="M -2 28 L -4 34 M 8 28 L 8 34" stroke="#ef4444" strokeWidth="3" />
      <path d="M -20 14 L -37 30 L -28 35 L -12 22 Z" fill={s} stroke={l} />
      <ellipse cx="-2" cy="8" rx="22" ry="20" fill={b} stroke={l} transform="rotate(-20 -2 8)" />
      <path d="M 15 -2 Q 21 20 0 29 Q -13 31 -16 22 Q 4 22 15 -2 Z" fill={o} stroke={ol} />
      <path d="M -19 0 Q -4 -6 6 6 Q -4 22 -25 20 Z" fill={s} stroke={l} />
      <circle cx="-12" cy="7" r="2" fill={h} stroke="none" />
      <circle cx="-6" cy="12" r="2" fill={h} stroke="none" />
      <circle cx="-14" cy="14" r="2" fill={h} stroke="none" />
      <path d="M 22 -16 L 50 -10 L 22 -5 Z" fill="#334155" stroke="#1e293b" />
      <circle cx="10" cy="-14" r="16" fill={b} stroke={l} />
      <ellipse cx="13" cy="-5" rx="8" ry="5" fill={o} stroke="none" />
      <ellipse cx="21" cy="1" rx="5" ry="3.5" fill="#fff" stroke="none" />
      <ellipse cx="4" cy="-24" rx="6" ry="2.5" fill={h} stroke="none" />
      <Eye x={13} y={-17} r={5.5} line={l} />
    </g>
  );
}

function Otter() {
  const b = '#b07a4f', s = '#8b5a35', l = '#5c3a1e', w = '#efd9b8';
  return (
    <g>
      <path d="M -26 8 Q -44 8 -49 -2 Q -40 -3 -26 0 Z" fill={s} stroke={l} />
      <ellipse cx="-20" cy="-6" rx="5" ry="8" fill={s} stroke={l} transform="rotate(-25 -20 -6)" />
      <ellipse cx="-10" cy="-8" rx="5" ry="8" fill={s} stroke={l} transform="rotate(-10 -10 -8)" />
      <ellipse cx="-2" cy="6" rx="29" ry="13" fill={b} stroke={l} />
      <ellipse cx="0" cy="1" rx="21" ry="7" fill={w} stroke="none" />
      <path d="M 4 -6 Q 10 -20 17 -6 Z" fill="#f9a8d4" stroke="#ec4899" />
      <path d="M 10 -14 L 10 -6 M 7 -11 L 8 -6 M 13 -11 L 12 -6" stroke="#ec4899" strokeWidth="1" />
      <circle cx="5" cy="-5" r="4.5" fill={s} stroke={l} />
      <circle cx="16" cy="-5" r="4.5" fill={s} stroke={l} />
      <circle cx="21" cy="-20" r="4.5" fill={s} stroke={l} />
      <circle cx="38" cy="-20" r="4.5" fill={s} stroke={l} />
      <circle cx="29" cy="-8" r="15" fill={b} stroke={l} />
      <ellipse cx="29" cy="-1" rx="10" ry="6.5" fill={w} stroke="none" />
      <ellipse cx="29" cy="-4" rx="3.5" ry="2.5" fill={INK} stroke="none" />
      <path d="M 26 1 Q 29 4 32 1" fill="none" stroke={l} strokeWidth="1.5" />
      <path d="M 21 -1 L 12 -3 M 21 2 L 12 3 M 37 -1 L 46 -3 M 37 2 L 46 3" stroke={l} strokeWidth="1.2" />
      <Eye x={23} y={-12} r={4.5} line={l} look={0} />
      <Eye x={35} y={-12} r={4.5} line={l} look={0} />
    </g>
  );
}

function Biber() {
  const b = '#a0632f', s = '#7c4a21', l = '#4a2c12', h = '#c98d58';
  return (
    <g>
      <ellipse cx="-28" cy="36" rx="19" ry="8" fill="#57534e" stroke="#292524" transform="rotate(-12 -28 36)" />
      <path d="M -38 34 L -30 42 M -30 31 L -22 39 M -22 29 L -16 35 M -40 40 L -30 32 M -32 42 L -22 30" stroke="#78716c" strokeWidth="1.5" />
      <ellipse cx="0" cy="16" rx="24" ry="26" fill={b} stroke={l} />
      <ellipse cx="6" cy="20" rx="14" ry="17" fill={h} stroke="none" />
      <ellipse cx="-10" cy="42" rx="9" ry="4.5" fill={s} stroke={l} />
      <ellipse cx="14" cy="42" rx="9" ry="4.5" fill={s} stroke={l} />
      <rect x="-20" y="4" width="46" height="7" rx="3.5" fill="#d97706" stroke="#92400e" />
      <path d="M 22 4 Q 30 -4 36 0 Q 30 6 22 4 Z" fill="#4ade80" stroke="#16a34a" />
      <ellipse cx="-2" cy="7" rx="6" ry="5" fill={s} stroke={l} />
      <ellipse cx="16" cy="7" rx="6" ry="5" fill={s} stroke={l} />
      <circle cx="-6" cy="-32" r="5" fill={s} stroke={l} />
      <circle cx="18" cy="-33" r="5" fill={s} stroke={l} />
      <circle cx="6" cy="-18" r="18" fill={b} stroke={l} />
      <ellipse cx="0" cy="-30" rx="5" ry="2.5" fill={h} stroke="none" />
      <ellipse cx="7" cy="-9" rx="11" ry="8" fill="#e6b789" stroke={l} />
      <rect x="2" y="-5" width="10" height="10" rx="2" fill="#fef3c7" stroke="#b45309" />
      <path d="M 7 -5 L 7 5" stroke="#b45309" strokeWidth="1.5" />
      <ellipse cx="7" cy="-14" rx="4.5" ry="3" fill={INK} stroke="none" />
      <Eye x={-1} y={-22} r={5} line={l} look={0} />
      <Eye x={14} y={-23} r={5} line={l} look={0} />
    </g>
  );
}

function Eule() {
  const b = '#a8703f', s = '#8a5a30', l = '#5c3a1e', w = '#f3dcb5', f = '#f8ead0';
  return (
    <g>
      <path d="M -22 -20 L -27 -43 L -9 -30 Z" fill={b} stroke={l} />
      <path d="M 22 -20 L 27 -43 L 9 -30 Z" fill={b} stroke={l} />
      <ellipse cx="0" cy="8" rx="30" ry="36" fill={b} stroke={l} />
      <ellipse cx="0" cy="22" rx="18" ry="20" fill={w} stroke="none" />
      <path d="M -10 14 L -7 18 L -4 14 M 4 14 L 7 18 L 10 14 M -4 26 L -1 30 L 2 26 M -12 28 L -10 31 M 8 28 L 10 31" fill="none" stroke={s} />
      <path d="M -27 -2 Q -42 20 -26 38 Q -16 20 -22 -2 Z" fill={s} stroke={l} />
      <path d="M 27 -2 Q 42 20 26 38 Q 16 20 22 -2 Z" fill={s} stroke={l} />
      <circle cx="-12" cy="-10" r="13" fill={f} stroke={s} />
      <circle cx="12" cy="-10" r="13" fill={f} stroke={s} />
      {[-12, 12].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-10} r={9} fill="#fde047" stroke="#d97706" />
          <circle cx={x} cy={-10} r={5.2} fill={INK} stroke="none" />
          <circle cx={x + 1.8} cy={-12} r={1.8} fill="#fff" stroke="none" />
        </g>
      ))}
      <path d="M -4.5 -2 L 4.5 -2 L 0 7 Z" fill="#f59e0b" stroke="#b45309" />
      {[-10, 10].map((x) => (
        <g key={x}>
          <circle cx={x - 4} cy={44} r={3} fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
          <circle cx={x} cy={45} r={3} fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
          <circle cx={x + 4} cy={44} r={3} fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
        </g>
      ))}
    </g>
  );
}

function Storch() {
  const l = '#94a3b8', r = '#ef4444', rl = '#b91c1c';
  const neck = 'M -12 -4 C -20 -14, -12 -24, -18 -32';
  return (
    <g>
      <path d="M 0 8 L 0 48 M -7 48 L 6 48" stroke={rl} strokeWidth="5" />
      <path d="M 0 8 L 0 48 M -7 48 L 6 48" stroke={r} strokeWidth="2.5" />
      <path d="M 7 8 L 15 22 L 4 27" fill="none" stroke={rl} strokeWidth="5" />
      <path d="M 7 8 L 15 22 L 4 27" fill="none" stroke={r} strokeWidth="2.5" />
      <path d={neck} fill="none" stroke={l} strokeWidth="11" />
      <path d={neck} fill="none" stroke="#fff" strokeWidth="7" />
      <path d="M -17 -4 Q -10 -16 10 -14 Q 30 -12 40 -4 L 46 2 Q 30 11 6 11 Q -14 11 -17 -4 Z" fill="#fff" stroke={l} />
      <path d="M 2 -7 Q 22 -14 46 1 Q 30 9 10 7 Z" fill="#334155" stroke="#1e293b" />
      <path d="M 2 -7 Q 14 -12 26 -9 Q 14 -4 2 -7 Z" fill="#fff" stroke={l} strokeWidth="1.5" />
      <circle cx="-18" cy="-34" r="7.5" fill="#fff" stroke={l} />
      <path d="M -24 -37 L -50 -30 L -24 -31 Z" fill={r} stroke={rl} />
      <Eye x={-18} y={-36} r={4} line={l} look={-0.25} />
    </g>
  );
}

function Flamingo() {
  const b = '#f9a8d4', s = '#f472b6', l = '#db2777', h = '#fce7f3';
  const neck = 'M 12 -4 C 30 -12, 4 -24, 14 -34 C 18 -40, 24 -40, 25 -38';
  return (
    <g>
      <path d="M -2 10 L -2 48 M -9 48 L 4 48" stroke={l} strokeWidth="5" />
      <path d="M -2 10 L -2 48 M -9 48 L 4 48" stroke={b} strokeWidth="2.5" />
      <path d="M 3 10 L 13 24 L 1 28" fill="none" stroke={l} strokeWidth="5" />
      <path d="M 3 10 L 13 24 L 1 28" fill="none" stroke={b} strokeWidth="2.5" />
      <path d={neck} fill="none" stroke={l} strokeWidth="10" />
      <path d={neck} fill="none" stroke={b} strokeWidth="6" />
      <path d="M -26 -4 L -40 -10 L -35 5 Z" fill={s} stroke={l} />
      <ellipse cx="-4" cy="0" rx="25" ry="14" fill={b} stroke={l} transform="rotate(-8 -4 0)" />
      <path d="M -24 -1 Q -10 -10 14 0 Q 0 11 -20 8 Z" fill={s} stroke={l} />
      <ellipse cx="-12" cy="-8" rx="7" ry="2.5" fill={h} stroke="none" />
      <circle cx="25" cy="-38" r="8" fill={b} stroke={l} />
      <path d="M 31 -42 Q 43 -41 43 -32 Q 41 -27 36 -29 Q 36 -35 31 -34 Z" fill="#fff7ed" stroke={l} />
      <path d="M 43 -33 Q 42 -27 36 -29 Q 38 -31.5 43 -33 Z" fill={INK} stroke={INK} strokeWidth="1" />
      <Eye x={25} y={-40} r={4} line={l} />
    </g>
  );
}

function Krokodil() {
  const b = '#65a30d', s = '#4d7c0f', l = '#365314', h = '#a3e635', w = '#d9f99d';
  const teeth = [-41, -35, -29, -23, -17];
  return (
    <g>
      <path d="M 24 -3 Q 40 -5 50 -12 Q 45 6 26 14 Z" fill={b} stroke={l} />
      <path d="M 14 10 L 12 22 L 23 22 L 23 10 Z" fill={s} stroke={l} />
      <path d="M -6 10 L -8 22 L 3 22 L 3 10 Z" fill={s} stroke={l} />
      {[
        [-2, -8],
        [8, -10],
        [18, -9],
        [27, -6],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={4.5} fill={s} stroke={l} />
      ))}
      <ellipse cx="6" cy="4" rx="25" ry="13" fill={b} stroke={l} />
      <path d="M -17 9 Q 6 21 29 7 Q 6 14 -17 9 Z" fill={w} stroke="none" />
      <ellipse cx="4" cy="-3" rx="9" ry="3" fill={h} stroke="none" />
      {teeth.map((x) => (
        <path key={x} d={`M ${x} 3.5 L ${x + 2.5} 9 L ${x + 5} 3.5 Z`} fill="#fff" stroke={l} strokeWidth="1" />
      ))}
      <path d="M -10 -7 L -42 -5 Q -50 -3 -48 5 Q -46 10 -40 10 L -10 12 Z" fill={b} stroke={l} />
      {teeth.map((x) => (
        <path key={x} d={`M ${x} 5 L ${x + 2.5} 10 L ${x + 5} 5 Z`} fill="#fff" stroke={l} strokeWidth="1" />
      ))}
      <path d="M -46 4 L -12 5 Q -8 4 -6 0" fill="none" stroke={l} />
      <circle cx="-44" cy="-5" r="3.5" fill={b} stroke={l} />
      <circle cx="-15" cy="-12" r="9.5" fill={b} stroke={l} />
      <Eye x={-15} y={-14} r={6.5} line={l} look={-0.25} />
    </g>
  );
}

export const ANIMALS: Tier[] = [
  { name: 'Fisch', Art: Fisch },
  { name: 'Ente', Art: Ente },
  { name: 'Schnecke', Art: Schnecke },
  { name: 'Marienkäfer', Art: Marienkaefer },
  { name: 'Schmetterling', Art: Schmetterling },
  { name: 'Libelle', Art: Libelle },
  { name: 'Schildkröte', Art: Schildkroete },
  { name: 'Biene', Art: Biene },
  { name: 'Igel', Art: Igel },
  { name: 'Hase', Art: Hase },
  { name: 'Krebs', Art: Krebs },
  { name: 'Eichhörnchen', Art: Eichhoernchen },
  { name: 'Schwan', Art: Schwan },
  { name: 'Eisvogel', Art: Eisvogel },
  { name: 'Otter', Art: Otter },
  { name: 'Biber', Art: Biber },
  { name: 'Eule', Art: Eule },
  { name: 'Storch', Art: Storch },
  { name: 'Flamingo', Art: Flamingo },
  { name: 'Krokodil', Art: Krokodil },
];

export const animalAt = (i: number) => ANIMALS[((i % ANIMALS.length) + ANIMALS.length) % ANIMALS.length];

/** Shared stroke defaults for all animal art. */
export function TierArt({ index }: { index: number }) {
  const { Art } = animalAt(index);
  return (
    <g strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
      <Art />
    </g>
  );
}

/** SVG filter that paints a shape in one flat colour, keeping its outline. */
export function SchattenFilter({ id, color = '#0c4a6e', opacity = 0.35 }: { id: string; color?: string; opacity?: number }) {
  return (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feFlood floodColor={color} floodOpacity={opacity} />
      <feComposite in2="SourceAlpha" operator="in" />
    </filter>
  );
}

export function AnimalIcon({
  index,
  size = 40,
  silhouette = false,
  className,
}: {
  index: number;
  size?: number;
  silhouette?: boolean;
  className?: string;
}) {
  const id = `tier-schatten-${useId().replace(/:/g, '')}`;
  const { name } = animalAt(index);
  return (
    <svg
      className={`tier-icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      role="img"
      aria-label={silhouette ? 'Wer kommt als Nächstes?' : name}
    >
      {silhouette && (
        <defs>
          <SchattenFilter id={id} color="#334155" opacity={0.55} />
        </defs>
      )}
      <g filter={silhouette ? `url(#${id})` : undefined}>
        <TierArt index={index} />
      </g>
    </svg>
  );
}
