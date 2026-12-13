/**
 * Dev preview for the pond (served as /dev/teich.html): all animals large and at 40 px,
 * and the pond with a star slider, a width switch and a "new animal" button.
 */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { STARS_PER_ANIMAL } from '../../core/frosch';
import '../../styles.css';
import { Teich } from '../Teich';
import { ANIMALS, AnimalIcon } from '../tiere';

const box = { padding: 16, background: '#fff', borderRadius: 16, marginBottom: 20 } as const;

function Preview() {
  const [sterne, setSterne] = useState(57);
  const [neu, setNeu] = useState(false);
  const [run, setRun] = useState(0);
  const [breite, setBreite] = useState(880);
  const [tapped, setTapped] = useState('');
  const [gross, setGross] = useState<number | null>(null);

  const newAnimal = () => {
    setSterne((s) => Math.min(260, (Math.floor(s / STARS_PER_ANIMAL) + 1) * STARS_PER_ANIMAL));
    setNeu(true);
    setRun((r) => r + 1);
  };

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 16 }}>
      <h1>Teich-Vorschau</h1>
      <section style={box}>
        <label>
          Sterne: <b>{sterne}</b>{' '}
          <input
            type="range"
            min={0}
            max={260}
            value={sterne}
            onChange={(e) => {
              setSterne(Number(e.target.value));
              setNeu(false);
            }}
            style={{ width: 300, verticalAlign: 'middle' }}
          />
        </label>{' '}
        <button onClick={newAnimal}>Neues Tier!</button>{' '}
        {[340, 600, 880].map((w) => (
          <button key={w} onClick={() => setBreite(w)} style={{ fontWeight: w === breite ? 800 : 400 }}>
            {w}px
          </button>
        ))}{' '}
        <span>{tapped && `Angetippt: ${tapped}`}</span>
        <div style={{ maxWidth: breite, marginTop: 12 }}>
          <Teich key={run} sterne={sterne} neu={neu} onTap={(i) => setTapped(`${ANIMALS[i % ANIMALS.length].name} (#${i + 1})`)} />
        </div>
      </section>

      <section style={box}>
        <h2>Alle Tiere</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
          {ANIMALS.map((t, i) => (
            <figure key={t.name} onClick={() => setGross(i)} style={{ margin: 0, textAlign: 'center', background: '#f0f9ff', borderRadius: 12, padding: 8 }}>
              <AnimalIcon index={i} size={130} />
              <figcaption>
                {i + 1}. {t.name}
              </figcaption>
            </figure>
          ))}
        </div>
        {gross !== null && (
          <div style={{ textAlign: 'center' }} onClick={() => setGross(null)}>
            <AnimalIcon index={gross} size={420} />
          </div>
        )}
        <h3>Mit 40 px</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ANIMALS.map((t, i) => (
            <AnimalIcon key={t.name} index={i} size={40} />
          ))}
        </div>
        <h3>Als Schatten</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {ANIMALS.map((t, i) => (
            <AnimalIcon key={t.name} index={i} size={48} silhouette />
          ))}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
