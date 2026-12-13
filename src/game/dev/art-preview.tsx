// Dev-only gallery for the scene art: http://localhost:5173/dev/art.html
import { useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Backdrop, Droplet, Fly, Frog, FROG_MOUTH, FROG_POSES, LilyPad, Shadow, Sparkle, Splash, Star, Zzz } from '../art';

/** Phone: a 600-wide stage shown ~340 CSS px wide. */
const GAME = 340 / 600;

function Cell({ box, scale, label, children }: { box: [number, number, number, number]; scale: number; label: string; children: ReactNode }) {
  const [x, y, w, h] = box;
  return (
    <div className="cell">
      <svg viewBox={`${x} ${y} ${w} ${h}`} width={w * scale} height={h * scale}>
        {children}
      </svg>
      {label}
    </div>
  );
}

function Frogs({ scale }: { scale: number }) {
  return (
    <div className="row">
      {FROG_POSES.map((pose) =>
        ([1, -1] as const).map((facing) => (
          <Cell key={`${pose}${facing}`} box={[-50, -74, 100, 82]} scale={scale} label={`${pose} ${facing > 0 ? '→' : '←'}`}>
            <line x1={-50} x2={50} y1={0} y2={0} stroke="#e5e7eb" />
            <Frog pose={pose} facing={facing} />
            {scale > 1 && pose === 'eat' && <circle cx={FROG_MOUTH.x * facing} cy={FROG_MOUTH.y} r={1.5} fill="red" />}
          </Cell>
        )),
      )}
    </div>
  );
}

function Things({ scale }: { scale: number }) {
  const [splash, setSplash] = useState(0);
  return (
    <div className="row">
      <Cell box={[-20, -16, 40, 32]} scale={scale} label="Fly">
        <Fly />
      </Cell>
      <Cell box={[-38, -20, 76, 36]} scale={scale} label="LilyPad">
        <LilyPad />
      </Cell>
      <Cell box={[-38, -20, 76, 36]} scale={scale} label="LilyPad flower">
        <LilyPad flower />
      </Cell>
      <Cell box={[-16, -16, 32, 32]} scale={scale} label="Star">
        <Star />
      </Cell>
      <Cell box={[-16, -16, 32, 32]} scale={scale} label="Star empty">
        <Star filled={false} />
      </Cell>
      <div onClick={() => setSplash(splash + 1)} title="Klick: nochmal">
        <Cell box={[-32, -26, 64, 36]} scale={scale} label="Splash (klick)">
          <rect x={-32} y={0} width={64} height={10} fill="#7dd3fc" />
          <Splash key={splash} />
        </Cell>
      </div>
      <Cell box={[-10, -10, 20, 20]} scale={scale} label="Droplet">
        <Droplet />
      </Cell>
      <Cell box={[-10, -10, 20, 20]} scale={scale} label="Sparkle">
        <Sparkle />
      </Cell>
      <Cell box={[-4, -34, 32, 38]} scale={scale} label="Zzz">
        <Zzz />
      </Cell>
      <Cell box={[-28, -8, 56, 16]} scale={scale} label="Shadow">
        <Shadow />
      </Cell>
    </div>
  );
}

function arc(x1: number, x2: number, h: number, y: number) {
  const dx = x2 - x1;
  const cy = y - 1.33 * h;
  return `M ${x1} ${y} C ${x1 + 0.12 * dx} ${cy}, ${x2 - 0.12 * dx} ${cy}, ${x2} ${y}`;
}

/** Backdrop with the pieces placed the way the game will: 47 +3 → 50 (pad) +10 → 60, fly on 63. */
function Scene({ W, H, Y, shown, guides }: { W: number; H: number; Y: number; shown: number; guides: boolean }) {
  const x0 = 44;
  const span = W - 88;
  const at = (t: number) => x0 + span * t;
  const p = { a: at(0.08), pad: at(0.3), b: at(0.72), fly: at(0.95) };
  const blue = '#1d4ed8';
  return (
    <div className="scene">
      <svg viewBox={`0 0 ${W} ${H}`} width={shown} height={(shown * H) / W}>
        <Backdrop width={W} height={H} waterY={Y} />
        {guides && (
          <g stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1}>
            <line x1={0} x2={W} y1={Y - 110} y2={Y - 110} />
            <line x1={0} x2={W} y1={Y + 45} y2={Y + 45} />
          </g>
        )}
        <g transform={`translate(${p.pad} ${Y})`}>
          <LilyPad flower />
        </g>
        <line x1={18} x2={W - 18} y1={Y} y2={Y} stroke="#1f2937" strokeWidth={2} />
        {[p.a, p.pad, p.b, p.fly].map((x) => (
          <line key={x} x1={x} x2={x} y1={Y - 7} y2={Y + 7} stroke="#1f2937" strokeWidth={2} />
        ))}
        <g fill="none" stroke={blue} strokeWidth={2.5}>
          <path d={arc(p.a, p.pad, 20, Y)} />
          <path d={arc(p.pad, p.b, 58, Y)} />
        </g>
        <g fill={blue} fontSize={19} fontWeight={700} textAnchor="middle">
          <text x={(p.a + p.pad) / 2} y={Y - 27}>+3</text>
          <text x={(p.pad + p.b) / 2} y={Y - 65}>+10</text>
        </g>
        <g fill="#1f2937" fontSize={20} fontWeight={600} textAnchor="middle">
          <text x={p.a} y={Y + 31}>47</text>
          <text x={p.pad} y={Y + 31}>50</text>
          <text x={p.b} y={Y + 31}>60</text>
          <text x={p.fly} y={Y + 31}>63</text>
        </g>
        <g transform={`translate(${p.pad} ${Y - 1})`}>
          <Frog pose="sit" />
        </g>
        <g transform={`translate(${(p.b + p.fly) / 2} ${Y})`}>
          <Shadow width={34} />
        </g>
        <g transform={`translate(${(p.b + p.fly) / 2} ${Y - 40})`}>
          <Frog pose="jump" />
        </g>
        <g transform={`translate(${p.fly} ${Y - 26})`}>
          <Fly />
        </g>
        <g transform={`translate(${W - 20} 18)`}>
          <Star />
        </g>
        <g transform={`translate(${W - 48} 18)`}>
          <Star />
        </g>
        <g transform={`translate(${W - 76} 18)`}>
          <Star filled={false} />
        </g>
      </svg>
    </div>
  );
}

function Gallery() {
  const [guides, setGuides] = useState(true);
  return (
    <>
      <h1>Froschsprung – Art-Galerie</h1>
      <h2>Frosch, groß (3x)</h2>
      <Frogs scale={3} />
      <h2>Frosch, Spielgröße (wie auf dem Handy)</h2>
      <Frogs scale={GAME} />
      <h2>Fliege, Seerosen, Sterne, Extras (4x)</h2>
      <Things scale={4} />
      <h2>Spielgröße</h2>
      <Things scale={GAME} />
      <h2>Kulisse</h2>
      <label>
        <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Bänder zeigen (110 über, 45 unter der Linie)
      </label>
      <p>600 × 300, Wasser bei 185 – in voller Größe und so breit wie auf dem Handy (340 px):</p>
      <Scene W={600} H={300} Y={185} shown={600} guides={guides} />
      <Scene W={600} H={300} Y={185} shown={340} guides={guides} />
      <p>360 × 240, Wasser bei 150:</p>
      <Scene W={360} H={240} Y={150} shown={360} guides={guides} />
      <Scene W={360} H={240} Y={150} shown={340} guides={guides} />
      <p>700 × 340, Wasser bei 210:</p>
      <Scene W={700} H={340} Y={210} shown={700} guides={guides} />
    </>
  );
}

// Reuse the root when hot reload re-runs this module.
const el = document.getElementById('root') as HTMLElement & { artRoot?: Root };
(el.artRoot ??= createRoot(el)).render(<Gallery />);
