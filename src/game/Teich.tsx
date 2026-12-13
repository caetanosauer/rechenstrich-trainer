/**
 * "Dein Teich": an illustrated pond that fills up with the collected animals.
 *
 * Export:
 * - `Teich({ sterne, neu = false, onTap })`
 *   - `sterne`: total stars; `pondState(sterne)` gives the animals collected and the stars towards the next one.
 *   - `neu`: true right after the newest animal arrived; it gets an entrance and its name is shown.
 *     The entrance plays when `neu` turns true (or on mount with `neu`); remount with a new `key` to replay.
 *   - `onTap(index)`: called with the collection number when she taps an animal (for a sound).
 *
 * Every animal has a fixed place that suits it (water, surface, shore, air). From the 21st animal on,
 * the animals come again as babies: a small copy swims next to the parent and a badge shows the count.
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { pondState, STARS_PER_ANIMAL } from '../core/frosch';
import { ANIMALS, AnimalIcon, SchattenFilter, TierArt } from './tiere';
import './teich.css';

const W = 800;
const H = 400;
const N = ANIMALS.length;

interface Platz {
  x: number;
  y: number;
  /** Scale of the 100-unit art box. */
  s: number;
  /** 0 under water, 1 back shore and tree, 2 water surface, 3 front shore, 4 air. */
  layer: 0 | 1 | 2 | 3 | 4;
  idle: string;
  flip?: boolean;
  /** Waterline in art units: draws a ripple ring there. */
  wasser?: number;
  /** Where a baby sits, in art units. */
  baby?: [number, number];
  /** Contact point (feet, waterline) in art units; it stays put when animals are drawn bigger on phones. */
  fuss?: number;
}

/** One place per animal, same order as ANIMALS. */
const PLAETZE: Platz[] = [
  { x: 345, y: 332, s: 0.55, layer: 0, idle: 'schwimm', fuss: 0 }, // Fisch
  { x: 525, y: 250, s: 0.62, layer: 2, idle: 'treib', wasser: 25, baby: [-62, 14], fuss: 25 }, // Ente
  { x: 140, y: 374, s: 0.5, layer: 3, idle: 'kriech', baby: [70, 10], fuss: 32 }, // Schnecke
  { x: 302, y: 242, s: 0.42, layer: 2, idle: 'wipp', baby: [60, 30], fuss: 30 }, // Marienkäfer
  { x: 330, y: 100, s: 0.55, layer: 4, idle: 'flatter', baby: [-70, 30], fuss: 0 }, // Schmetterling
  { x: 470, y: 148, s: 0.55, layer: 4, idle: 'schweb', baby: [-60, 34], fuss: 0 }, // Libelle
  { x: 600, y: 316, s: 0.6, layer: 2, idle: 'atme', baby: [-48, 12], fuss: 30 }, // Schildkröte
  { x: 240, y: 160, s: 0.48, layer: 4, idle: 'summ', baby: [-70, 24], fuss: 0 }, // Biene
  { x: 298, y: 186, s: 0.5, layer: 1, idle: 'atme', baby: [-62, 14], fuss: 28 }, // Igel
  { x: 385, y: 172, s: 0.55, layer: 1, idle: 'hoppel', baby: [52, 22], fuss: 49 }, // Hase
  { x: 470, y: 376, s: 0.48, layer: 3, idle: 'krabbel', baby: [64, 12], fuss: 40 }, // Krebs
  { x: 100, y: 214, s: 0.55, layer: 1, idle: 'atme', baby: [50, 22], fuss: 45 }, // Eichhörnchen
  { x: 215, y: 296, s: 0.8, layer: 2, idle: 'treib', wasser: 25, baby: [56, 12], fuss: 25 }, // Schwan
  { x: 738, y: 233, s: 0.48, layer: 2, idle: 'wipp', baby: [-22, 104], fuss: 34 }, // Eisvogel
  { x: 430, y: 318, s: 0.7, layer: 2, idle: 'treib', wasser: 12, baby: [-60, 18], fuss: 12 }, // Otter
  { x: 632, y: 178, s: 0.55, layer: 1, idle: 'atme', baby: [54, 22], fuss: 44 }, // Biber
  { x: 128, y: 99, s: 0.5, layer: 1, idle: 'kopf', baby: [40, 12], fuss: 46 }, // Eule
  { x: 110, y: 290, s: 0.85, layer: 2, idle: 'steh', wasser: 42, baby: [44, 30], fuss: 48 }, // Storch
  { x: 682, y: 300, s: 0.85, layer: 2, idle: 'steh', wasser: 42, baby: [-46, 30], fuss: 48 }, // Flamingo
  { x: 650, y: 376, s: 0.8, layer: 3, idle: 'atme', baby: [-62, 14], fuss: 22 }, // Krokodil
];

const DRAW_ORDER = PLAETZE.map((_, i) => i).sort(
  (a, b) => PLAETZE[a].layer - PLAETZE[b].layer || PLAETZE[a].y - PLAETZE[b].y,
);

const POND =
  'M 58 285 C 58 228, 200 203, 400 205 C 600 207, 765 222, 768 282 C 771 340, 620 365, 400 365 C 180 365, 58 342, 58 285 Z';

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z';

/** How many times animal slot i has been collected. */
/** Phones get bigger animals so they stay recognisable; positions keep their contact point. */
function boosted(p: Platz, boost: number): Platz {
  const s = p.s * boost;
  return { ...p, s, y: p.y - (p.fuss ?? 40) * (s - p.s) };
}

const countOf = (animals: number, slot: number) => (animals > slot ? Math.floor((animals - 1 - slot) / N) + 1 : 0);

export function Teich({ sterne, neu = false, onTap }: { sterne: number; neu?: boolean; onTap?: (index: number) => void }) {
  const { animals, rest } = pondState(sterne);
  const uid = useId().replace(/:/g, '');
  const [tap, setTap] = useState<{ slot: number; n: number } | null>(null);
  const [label, setLabel] = useState<number | null>(null);
  const timer = useRef<number>();
  const newSlot = animals > 0 ? (animals - 1) % N : -1;
  const nextSlot = animals % N;
  const buehne = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(880);

  useEffect(() => {
    const el = buehne.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      setBreite(Math.round(e.contentRect.width / 20) * 20 || 880);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Narrow screens: bigger animals, and tags and badges that keep a readable size.
  const boost = Math.min(1.45, Math.max(1, 1 + (720 - breite) / 800));
  const k = Math.min(2, Math.max(1, 640 / breite));
  const plaetze = PLAETZE.map((p) => boosted(p, boost));

  const showLabel = (slot: number, ms: number) => {
    setLabel(slot);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLabel(null), ms);
  };

  useEffect(() => {
    if (neu && newSlot >= 0) showLabel(newSlot, 3800);
  }, [neu, newSlot]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const tapSlot = (slot: number) => {
    setTap((t) => ({ slot, n: (t?.n ?? 0) + 1 }));
    showLabel(slot, 2200);
    const c = countOf(animals, slot);
    onTap?.(slot + (c - 1) * N);
  };

  return (
    <section className="teich-karte">
      <div className="teich-kopf">
        <h3>Dein Teich</h3>
        {animals > 0 && (
          <span className="teich-zahl">
            {animals} {animals === 1 ? 'Tier' : 'Tiere'}
          </span>
        )}
      </div>
      <div className="teich-buehne" ref={buehne}>
        <svg className="teich-bild" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Dein Teich mit ${animals} Tieren`}>
          <defs>
            <linearGradient id={`${uid}-himmel`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e0f2fe" />
              <stop offset="1" stopColor="#f0f9ff" />
            </linearGradient>
            <linearGradient id={`${uid}-wasser`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7dd3fc" />
              <stop offset="0.55" stopColor="#38bdf8" />
              <stop offset="1" stopColor="#0ea5e9" />
            </linearGradient>
            <clipPath id={`${uid}-teich`}>
              <path d={POND} />
            </clipPath>
            <SchattenFilter id={`${uid}-schatten`} />
          </defs>

          <Hintergrund uid={uid} />

          {DRAW_ORDER.map((slot) => {
            const p = plaetze[slot];
            const base = PLAETZE[slot];
            const count = countOf(animals, slot);
            const decor =
              slot === 3 ? <Seerose key="pad" x={base.x} y={base.y + 12} r={30} /> : slot === 13 ? <Pfahl key="post" x={base.x} y={base.y} /> : slot === 6 ? <Stein key="rock" x={base.x} y={base.y + 22} /> : null;
            let body = null;
            if (count > 0) {
              body = (
                <TierPlatz
                  slot={slot}
                  p={p}
                  count={count}
                  ankunft={neu && slot === newSlot}
                  tapN={tap?.slot === slot ? tap.n : 0}
                  onTap={() => tapSlot(slot)}
                  k={k}
                />
              );
            } else if (slot === nextSlot) {
              body = <Raetsel p={p} slot={slot} k={k} filter={`url(#${uid}-schatten)`} />;
            }
            return (
              <g key={slot}>
                {decor}
                {body}
              </g>
            );
          })}

          {label !== null && countOf(animals, label) > 0 && <Schild key={label} slot={label} p={plaetze[label]} k={k} />}
        </svg>
        {animals === 0 && (
          <p className="teich-hinweis">
            Noch ist es still im Teich. Sammle {STARS_PER_ANIMAL} Sterne, dann zieht das erste Tier ein!
          </p>
        )}
      </div>
      <div className="teich-leiste">
        <div className="teich-naechstes" aria-hidden="true">
          <AnimalIcon index={animals} size={46} silhouette />
          <span>?</span>
        </div>
        <div className="teich-leiste-text">
          <div className="teich-sternreihe" aria-label={`${rest} von ${STARS_PER_ANIMAL} Sternen`}>
            {Array.from({ length: STARS_PER_ANIMAL }, (_, i) => (
              <svg key={i} viewBox="0 0 24 24" className={i < rest ? 'teich-stern voll' : 'teich-stern'}>
                <path d={STAR} />
              </svg>
            ))}
          </div>
          <p>
            {animals === 0 && rest === 0
              ? 'Wer zieht als Erstes ein?'
              : STARS_PER_ANIMAL - rest === 1
                ? 'Nur noch 1 Stern, dann kommt ein neues Tier!'
                : `Noch ${STARS_PER_ANIMAL - rest} Sterne, dann kommt ein neues Tier!`}
          </p>
        </div>
      </div>
    </section>
  );
}

function TierPlatz({
  slot,
  p,
  count,
  ankunft,
  tapN,
  onTap,
  k,
}: {
  slot: number;
  p: Platz;
  count: number;
  ankunft: boolean;
  tapN: number;
  onTap: () => void;
  k: number;
}) {
  const { name } = ANIMALS[slot];
  const delay = { animationDelay: `${-((slot * 1.37) % 5)}s` } as CSSProperties;
  const sx = p.flip ? -p.s : p.s;
  const [bx, by] = p.baby ?? [55, 10];
  const one = (baby: boolean) => (
    <g className={`tier-idle tier-i-${p.idle}`} style={baby ? { animationDelay: `${-((slot * 1.37 + 1.7) % 5)}s` } : delay}>
      {p.wasser !== undefined && <ellipse className="tier-kreis" cx="0" cy={p.wasser} rx="40" ry="7" />}
      <TierArt index={slot} />
    </g>
  );
  // In the second lap the newest arrival is the baby.
  const babyNew = ankunft && count > 1;
  return (
    <g
      transform={`translate(${p.x} ${p.y})`}
      className="tier-platz"
      role="button"
      tabIndex={0}
      aria-label={name}
      onClick={onTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap();
        }
      }}
    >
      {ankunft && <Funken r={Math.max(36, 50 * p.s)} />}
      {/* Under-water animals look a little faded. */}
      <g transform={`scale(${sx} ${p.s})`} opacity={p.layer === 0 ? 0.75 : undefined}>
        <circle r={Math.max(48, 26 / p.s)} fill="transparent" />
        <g key={tapN} className={tapN ? 'tier-tap tier-hops' : 'tier-tap'}>
          <g className={ankunft && !babyNew ? 'tier-ankunft' : undefined}>{one(false)}</g>
          {count > 1 && (
            <g transform={`translate(${bx} ${by}) scale(0.55)`}>
              <g className={babyNew ? 'tier-ankunft' : undefined}>{one(true)}</g>
            </g>
          )}
        </g>
      </g>
      {count > 1 && (
        <g className="teich-abzeichen" transform={`translate(${34 * p.s + 6} ${-44 * p.s}) scale(${k})`}>
          <circle r="12" />
          <text y="5">{count}</text>
        </g>
      )}
    </g>
  );
}

/** The next animal as a shadow with a question mark. */
function Raetsel({ p, slot, k, filter }: { p: Platz; slot: number; k: number; filter: string }) {
  return (
    <g transform={`translate(${p.x} ${p.y})`} className="teich-raetsel" aria-hidden="true">
      <g transform={`scale(${p.flip ? -p.s : p.s} ${p.s})`} filter={filter} opacity={p.layer === 0 ? 0.7 : undefined}>
        <TierArt index={slot} />
      </g>
      <g transform={`translate(${30 * p.s + 4} ${-40 * p.s}) scale(${k})`}>
        <g className="teich-frage">
          <circle r="13" />
          <text y="6">?</text>
        </g>
      </g>
    </g>
  );
}

/** Name tag above an animal. */
function Schild({ slot, p, k }: { slot: number; p: Platz; k: number }) {
  const name = ANIMALS[slot].name;
  const w = name.length * 11 + 26;
  const x = Math.min(W - (w / 2 + 6) * k, Math.max((w / 2 + 6) * k, p.x));
  const top = p.y - 52 * p.s - 30 * k;
  const y = top < 4 ? p.y + 50 * p.s + 4 : top;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} pointerEvents="none">
      <g className="teich-schild">
        <rect x={-w / 2} y="0" width={w} height="28" rx="14" />
        <text x="0" y="20">
          {name}
        </text>
      </g>
    </g>
  );
}

/** Golden stars bursting out around a new animal. */
function Funken({ r }: { r: number }) {
  return (
    <g className="teich-funken" pointerEvents="none">
      <circle className="teich-glanzring" r={r} />
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 36 + 10})`}>
          <g transform={`translate(${r * 0.6} -6)`}>
            <path className="teich-funke" d={STAR} style={{ animationDelay: `${(i % 3) * 0.08}s` }} />
          </g>
        </g>
      ))}
    </g>
  );
}

function Seerose({ x, y, r, blume, rot = 0 }: { x: number; y: number; r: number; blume?: boolean; rot?: number }) {
  const a = (14 * Math.PI) / 180;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform={`scale(1 0.5) rotate(${rot})`}>
        <path
          d={`M 0 0 L ${r * Math.cos(a)} ${-r * Math.sin(a)} A ${r} ${r} 0 1 0 ${r * Math.cos(a)} ${r * Math.sin(a)} Z`}
          fill="#4ade80"
          stroke="#16a34a"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M 0 0 L ${-r * 0.7} ${-r * 0.4} M 0 0 L ${-r * 0.75} ${r * 0.3} M 0 0 L ${-r * 0.1} ${r * 0.75} M 0 0 L ${-r * 0.1} ${-r * 0.75}`}
          stroke="#16a34a"
          strokeWidth="1.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          opacity="0.6"
        />
      </g>
      {blume && <Blume x={-r * 0.2} y={-4} />}
    </g>
  );
}

function Blume({ x, y, farbe = '#f9a8d4', rand = '#ec4899', k = 1 }: { x: number; y: number; farbe?: string; rand?: string; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} strokeWidth="1.5" strokeLinejoin="round">
      {[-50, -20, 20, 50, 0].map((d) => (
        <ellipse key={d} cx="0" cy="-8" rx="4.5" ry="9" fill={farbe} stroke={rand} transform={`rotate(${d} 0 0)`} />
      ))}
      <circle cx="0" cy="-2" r="4" fill="#fde047" stroke="#f59e0b" />
    </g>
  );
}

function Wiesenblume({ x, y, farbe, rand, k = 1 }: { x: number; y: number; farbe: string; rand: string; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`} strokeWidth="1.5" strokeLinejoin="round">
      <path d="M 0 0 Q 2 -8 0 -16" stroke="#65a30d" strokeWidth="2.5" fill="none" />
      {[0, 72, 144, 216, 288].map((d) => (
        <circle key={d} cx={0} cy={-22} r="4" fill={farbe} stroke={rand} transform={`rotate(${d} 0 -16)`} />
      ))}
      <circle cx="0" cy="-16" r="3.5" fill="#fde047" stroke="#f59e0b" />
    </g>
  );
}

function Pfahl({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeWidth="2" strokeLinejoin="round">
      <path d="M -9 16 L -9 68 Q 0 72 9 68 L 9 16 Z" fill="#b45309" stroke="#78350f" />
      <path d="M -3 22 L -3 62" stroke="#92400e" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="0" cy="16" rx="9" ry="3.5" fill="#d97706" stroke="#78350f" />
      <ellipse className="tier-kreis" cx="0" cy="68" rx="20" ry="4" />
    </g>
  );
}

function Stein({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeWidth="2" strokeLinejoin="round">
      <path d="M -40 8 Q -38 -10 -10 -12 Q 26 -14 38 2 Q 42 12 30 14 L -32 14 Q -42 14 -40 8 Z" fill="#cbd5e1" stroke="#64748b" />
      <path d="M -26 -4 Q -6 -10 16 -8" stroke="#f1f5f9" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse className="tier-kreis" cx="0" cy="13" rx="46" ry="6" />
    </g>
  );
}

function Wolke({ x, y, k, cls }: { x: number; y: number; k: number; cls: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path
        className={cls}
        d="M 0 20 Q -24 20 -22 6 Q -20 -6 -6 -4 Q 0 -20 18 -16 Q 30 -26 44 -12 Q 60 -12 58 4 Q 58 20 40 20 Z"
        fill="#fff"
        stroke="#bae6fd"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </g>
  );
}

function Schilf({ x, y, k = 1, kolben = true }: { x: number; y: number; k?: number; kolben?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g className="teich-schilf" strokeLinecap="round" fill="none">
        <path d="M -8 0 Q -14 -40 -30 -66" stroke="#65a30d" strokeWidth="5" />
        <path d="M 6 0 Q 14 -46 30 -70" stroke="#65a30d" strokeWidth="5" />
        <path d="M -2 0 Q -6 -50 4 -92" stroke="#4d7c0f" strokeWidth="5" />
        {kolben && (
          <>
            <path d="M 2 0 Q 0 -50 -12 -104" stroke="#4d7c0f" strokeWidth="3" />
            <rect x="-20" y="-104" width="11" height="28" rx="5.5" fill="#92400e" stroke="#78350f" strokeWidth="2" transform="rotate(-10 -14 -90)" />
            <path d="M 10 0 Q 14 -40 18 -84" stroke="#4d7c0f" strokeWidth="3" />
            <rect x="12" y="-86" width="10" height="24" rx="5" fill="#92400e" stroke="#78350f" strokeWidth="2" transform="rotate(5 17 -74)" />
          </>
        )}
      </g>
    </g>
  );
}

function Gras({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <path
      d={`M ${x - 8 * k} ${y} Q ${x - 7 * k} ${y - 9 * k} ${x - 12 * k} ${y - 14 * k} M ${x} ${y} Q ${x} ${y - 12 * k} ${x + 2 * k} ${y - 18 * k} M ${x + 7 * k} ${y} Q ${x + 8 * k} ${y - 9 * k} ${x + 13 * k} ${y - 12 * k}`}
      stroke="#65a30d"
      strokeWidth="2.5"
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** Sky, sun, hills, tree, meadow, pond, lily pads and reeds. */
function Hintergrund({ uid }: { uid: string }) {
  return (
    <g pointerEvents="none">
      <rect x="0" y="0" width={W} height="220" fill={`url(#${uid}-himmel)`} />
      <g transform="translate(712 56)">
        <g className="teich-sonne">
          {Array.from({ length: 10 }, (_, i) => (
            <path key={i} d="M 0 -36 L 0 -47" stroke="#fde047" strokeWidth="6" strokeLinecap="round" transform={`rotate(${i * 36})`} />
          ))}
        </g>
        <circle r="28" fill="#fde047" stroke="#facc15" strokeWidth="2" />
        <path d="M -12 -4 Q -8 -9 -4 -4 M 4 -4 Q 8 -9 12 -4" stroke="#b45309" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M -8 6 Q 0 13 8 6" stroke="#b45309" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="-15" cy="4" r="4" fill="#fdba74" />
        <circle cx="15" cy="4" r="4" fill="#fdba74" />
      </g>
      <Wolke x={230} y={36} k={1} cls="teich-wolke" />
      <Wolke x={520} y={22} k={0.8} cls="teich-wolke teich-wolke-2" />
      <path
        d="M 0 172 Q 120 118 260 158 Q 380 110 520 152 Q 650 112 800 158 L 800 220 L 0 220 Z"
        fill="#d9f99d"
        stroke="#a3e635"
        strokeWidth="2"
      />
      <path d="M 0 186 Q 200 168 400 178 Q 600 168 800 182 L 800 400 L 0 400 Z" fill="#bef264" stroke="#84cc16" strokeWidth="2" />

      {/* Tree on the left, with a branch for the owl. */}
      <g strokeWidth="2" strokeLinejoin="round">
        <path d="M 38 244 Q 48 170 42 108 L 64 108 Q 62 170 78 244 Z" fill="#a16207" stroke="#713f12" />
        <path d="M 56 132 Q 100 120 156 124 Q 160 128 156 132 Q 100 132 60 144 Z" fill="#a16207" stroke="#713f12" />
        <path d="M 50 150 L 52 220" stroke="#854d0e" strokeWidth="3" strokeLinecap="round" />
        <g fill="#84cc16" stroke="#4d7c0f" strokeWidth="5">
          <circle cx="16" cy="36" r="50" />
          <circle cx="78" cy="22" r="44" />
          <circle cx="44" cy="82" r="36" />
          <circle cx="108" cy="64" r="30" />
        </g>
        <g fill="#84cc16">
          <circle cx="16" cy="36" r="50" />
          <circle cx="78" cy="22" r="44" />
          <circle cx="44" cy="82" r="36" />
          <circle cx="108" cy="64" r="30" />
        </g>
        <g fill="#65a30d">
          <path d="M 10 100 Q 44 118 80 104 Q 104 98 130 80 Q 120 94 100 96 Q 70 112 40 108 Q 18 108 10 100 Z" />
        </g>
        <g fill="#a3e635">
          <ellipse cx="66" cy="4" rx="16" ry="8" />
          <ellipse cx="2" cy="20" rx="14" ry="7" />
          <ellipse cx="104" cy="52" rx="9" ry="5" />
        </g>
        <g fill="#f87171" stroke="#b91c1c" strokeWidth="1.5">
          <circle cx="40" cy="40" r="5" />
          <circle cx="92" cy="30" r="5" />
          <circle cx="20" cy="70" r="5" />
        </g>
      </g>

      {[40, 175, 360, 455, 560, 700, 770].map((x, i) => (
        <Gras key={x} x={x} y={200 - (i % 2) * 4} k={0.8} />
      ))}
      <Wiesenblume x={205} y={202} farbe="#fff" rand="#cbd5e1" k={0.9} />
      <Wiesenblume x={262} y={198} farbe="#f9a8d4" rand="#ec4899" k={0.8} />
      <Wiesenblume x={222} y={204} farbe="#c4b5fd" rand="#8b5cf6" k={0.7} />
      <Wiesenblume x={560} y={196} farbe="#fff" rand="#cbd5e1" k={0.75} />
      <Wiesenblume x={720} y={200} farbe="#fde047" rand="#ca8a04" k={0.8} />

      {/* Pond with a sandy bank. */}
      <path d={POND} fill="none" stroke="#fde68a" strokeWidth="18" strokeLinejoin="round" />
      <path d={POND} fill="none" stroke="#fcd34d" strokeWidth="18" strokeDasharray="2 22" strokeLinecap="round" />
      <path d={POND} fill={`url(#${uid}-wasser)`} stroke="#0ea5e9" strokeWidth="3" />
      <g clipPath={`url(#${uid}-teich)`}>
        <path d="M 70 226 Q 400 192 760 238" stroke="#e0f2fe" strokeWidth="10" fill="none" opacity="0.55" />
        <ellipse cx="400" cy="300" rx="260" ry="40" fill="#bae6fd" opacity="0.25" />
        <g stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.8">
          <path className="teich-glitzer" d="M 300 280 L 322 280" />
          <path className="teich-glitzer teich-glitzer-2" d="M 520 320 L 548 320" />
          <path className="teich-glitzer teich-glitzer-3" d="M 640 250 L 656 250" />
          <path className="teich-glitzer teich-glitzer-2" d="M 170 340 L 188 340" />
          <path className="teich-glitzer" d="M 410 238 L 428 238" />
        </g>
        <ellipse className="teich-welle" cx="360" cy="290" rx="28" ry="6" />
        <ellipse className="teich-welle teich-welle-2" cx="560" cy="345" rx="24" ry="5" />
        <ellipse className="teich-welle teich-welle-3" cx="250" cy="250" rx="22" ry="5" />
      </g>
      <Seerose x={384} y={232} r={18} blume rot={30} />
      <Seerose x={560} y={292} r={20} rot={160} />
      <Seerose x={258} y={344} r={22} blume rot={-20} />
      <Seerose x={500} y={352} r={15} rot={90} />
      <Seerose x={700} y={340} r={16} blume rot={200} />
      <Seerose x={160} y={252} r={14} rot={-60} />

      <Schilf x={772} y={262} k={1} />
      <Schilf x={756} y={300} k={0.75} kolben={false} />
      <Schilf x={58} y={318} k={0.75} />
      <Schilf x={588} y={214} k={0.55} kolben={false} />

      {/* Front bank. */}
      <g>
        <Gras x={30} y={392} />
        <Gras x={250} y={396} k={1.1} />
        <Gras x={560} y={396} />
        <Gras x={780} y={390} k={1.1} />
        <Wiesenblume x={60} y={396} farbe="#f9a8d4" rand="#ec4899" />
        <Wiesenblume x={330} y={398} farbe="#fff" rand="#cbd5e1" k={0.9} />
        <Wiesenblume x={760} y={396} farbe="#c4b5fd" rand="#8b5cf6" />
        <ellipse cx="545" cy="388" rx="14" ry="7" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
        <ellipse cx="562" cy="392" rx="9" ry="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
      </g>
    </g>
  );
}
