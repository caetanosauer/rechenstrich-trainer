import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as sound from '../sound';
import { ambienceDemo, analyse, renderOffline, SOUNDS, type Fx, type Stats } from '../sound';

// Live players by name; the pond events have no live export, they only play inside the ambience.
const LIVE: Record<string, (arg: number) => void> = {
  tap: sound.tap,
  hop: sound.hop,
  land: sound.land,
  splash: sound.splash,
  wrong: sound.wrong,
  snap: sound.snap,
  star: sound.star,
  win: sound.win,
  animal: sound.animal,
  tired: sound.tired,
  animalTap: sound.animalTap,
};

interface Result {
  stats: Stats;
  declared: number;
  samples: Float32Array;
}

declare global {
  interface Window {
    soundStats?: Record<string, Stats & { declared: number }>;
  }
}

async function measure(fx: Fx, arg: number, seconds = 2.5): Promise<Result | null> {
  const r = await renderOffline(fx, arg, seconds);
  if (!r) return null;
  const stats = analyse(r.samples, r.sampleRate);
  return { stats, declared: r.declared, samples: r.samples };
}

function Wave({ samples, seconds }: { samples: Float32Array; seconds: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const { width: w, height: h } = c;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#d33';
    g.fillRect(0, h / 2 - (0.9 * h) / 2, w, 1);
    g.fillRect(0, h / 2 + (0.9 * h) / 2, w, 1);
    g.fillStyle = '#2a7';
    const per = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; x++) {
      let lo = 0;
      let hi = 0;
      for (let i = x * per; i < (x + 1) * per && i < samples.length; i++) {
        lo = Math.min(lo, samples[i]);
        hi = Math.max(hi, samples[i]);
      }
      g.fillRect(x, h / 2 - (hi * h) / 2, 1, Math.max(1, ((hi - lo) * h) / 2));
    }
  }, [samples]);
  return <canvas ref={ref} width={500} height={70} title={`${seconds} s, rote Linien = ±0.9`} />;
}

const fmt = (n: number, d = 3) => n.toFixed(d);

function Row({ name }: { name: string }) {
  const def = SOUNDS[name];
  const [arg, setArg] = useState(def.arg?.value ?? 0);
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => {
    let alive = true;
    measure(def.fx, arg).then((r) => {
      if (!alive || !r) return;
      setRes(r);
      window.soundStats = { ...window.soundStats, [def.arg ? `${name}(${arg})` : name]: { ...r.stats, declared: r.declared } };
    });
    return () => {
      alive = false;
    };
  }, [name, arg, def]);
  const live = LIVE[name];
  return (
    <tr>
      <td>
        <button type="button" disabled={!live} onClick={() => live?.(arg)}>
          ▶ {name}
        </button>
        {def.arg && (
          <label>
            {def.arg.label} {arg}
            <input
              type="range"
              min={def.arg.min}
              max={def.arg.max}
              value={arg}
              onChange={(e) => setArg(Number(e.target.value))}
            />
          </label>
        )}
      </td>
      <td>{res && <Wave samples={res.samples} seconds={2.5} />}</td>
      <td className="num">
        {res && (
          <>
            Peak {fmt(res.stats.peak)}
            <br />
            RMS {fmt(res.stats.rms)}
            <br />
            Dauer {fmt(res.stats.duration, 2)} s (geplant {fmt(res.declared, 2)})
            <br />
            Anfang {fmt(res.stats.startAbs, 4)} / Ende {fmt(res.stats.endAbs, 4)}
          </>
        )}
      </td>
    </tr>
  );
}

function Ambience() {
  const [res, setRes] = useState<Result | null>(null);
  useEffect(() => {
    measure(ambienceDemo, 0, 6).then((r) => {
      if (!r) return;
      setRes(r);
      window.soundStats = { ...window.soundStats, ambience: { ...r.stats, declared: r.declared } };
    });
  }, []);
  return (
    <tr>
      <td>
        <button type="button" onClick={sound.startAmbience}>
          ▶ Teich an
        </button>{' '}
        <button type="button" onClick={sound.stopAmbience}>
          ■ Teich aus
        </button>
      </td>
      <td>{res && <Wave samples={res.samples} seconds={6} />}</td>
      <td className="num">
        {res && (
          <>
            Demo 6 s (Wasser, Tropfen, Grille, Vogel)
            <br />
            Peak {fmt(res.stats.peak)} · RMS {fmt(res.stats.rms)}
          </>
        )}
      </td>
    </tr>
  );
}

function Page() {
  const { muted, toggle } = sound.useSound();
  return (
    <main>
      <h1>Klänge für Froschsprung</h1>
      <p>
        <button type="button" onClick={toggle}>
          {muted ? '🔇 Ton aus' : '🔊 Ton an'}
        </button>{' '}
        Wellenformen sind offline gerendert (mit Master-Kompressor); rote Linien bei ±0.9.
      </p>
      <table>
        <tbody>
          {Object.keys(SOUNDS).map((n) => (
            <Row key={n} name={n} />
          ))}
          <Ambience />
        </tbody>
      </table>
    </main>
  );
}

document.getElementById('sound-preview-style')?.remove();
const style = document.createElement('style');
style.id = 'sound-preview-style';
style.textContent = `
  body { font: 15px system-ui, sans-serif; margin: 1.5rem; background: #fff8e7; color: #234; }
  td { padding: 0.4rem 0.6rem; vertical-align: middle; border-bottom: 1px solid #e6dcc4; }
  td label { display: block; font-size: 13px; margin-top: 0.3rem; }
  button { font: inherit; padding: 0.4rem 0.8rem; border-radius: 0.5rem; border: 1px solid #bbb; background: #fff; cursor: pointer; }
  canvas { background: #fff; border-radius: 0.3rem; }
  .num { font: 12px ui-monospace, monospace; white-space: nowrap; }
`;
document.head.append(style);
// Reuse the root when hot reload runs this module again.
const host = document.getElementById('root') as HTMLElement & { root?: ReturnType<typeof createRoot> };
host.root ??= createRoot(host);
host.root.render(<Page />);
