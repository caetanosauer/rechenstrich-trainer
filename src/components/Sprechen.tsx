import { useMemo, useState } from 'react';
import { sprechsatz, words } from '../core/strategy';
import type { MistakeId, Solution } from '../core/types';
import { useSession } from '../session';

interface Option {
  text: string;
  mistake?: MistakeId;
  why?: string;
}

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 0.85;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

/** "Say it aloud": pick the right explanation sentence or put its parts in order. */
export function Sprechen({ sol, onDone }: { sol: Solution; onDone(): void }) {
  const { rng, record } = useSession();
  const parts = useMemo(() => sprechsatz(sol), [sol]);
  const full = parts.join(' ');
  const isH = sol.variant === 'H';
  const setup = useMemo(() => {
    const w = words(sol.task.op);
    const c = Math.abs(sol.jumps[1].delta);
    const helper = sol.jumps[0].to;
    const wrongWay = helper + Math.sign(sol.jumps[0].delta) * c;
    const options: Option[] = [
      { text: full },
      {
        text: `${parts[0]} Fertig!`,
        mistake: 'korrektur_vergessen',
        why: `Halt! Bei ${helper} bist du noch nicht fertig. Du hast ${c} zu viel ${w.getan}.`,
      },
      {
        text: `${parts[0]} ${parts[1]} also ${w.rechne} ${c} ist ${wrongWay}.`,
        mistake: 'korrektur_falsch',
        why: `Du hast schon zu viel ${w.getan}. Dann musst du wieder ${w.her}, also ${w.gegen} ${c}.`,
      },
    ];
    return { order: isH && rng.chance(0.5) ? null : rng.shuffle(parts), options: rng.shuffle(options) };
  }, [sol]); // eslint-disable-line react-hooks/exhaustive-deps

  const [chosen, setChosen] = useState<string[]>([]);
  const [why, setWhy] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [mistakes, setMistakes] = useState<MistakeId[]>([]);

  const finish = (m: MistakeId[]) => {
    setSolved(true);
    setWhy(null);
    record({ mode: 'sprechen', ok: m.length === 0, mistakes: m, tags: isH ? ['korrektur_vergessen', 'korrektur_falsch'] : [] });
  };

  const pickOption = (o: Option) => {
    if (!o.mistake) return finish(mistakes);
    setMistakes([...mistakes, o.mistake]);
    setWhy(o.why!);
  };

  const pickPart = (p: string) => {
    const next = [...chosen, p];
    if (parts[next.length - 1] !== p) {
      setMistakes([...mistakes, 'sonstiges']);
      setWhy('Diese Reihenfolge passt noch nicht. Was rechnest du zuerst?');
      return;
    }
    setWhy(null);
    setChosen(next);
    if (next.length === parts.length) finish(mistakes);
  };

  return (
    <section className="sprechen">
      <h3>🗣️ Sprich den Rechenweg laut mit!</h3>
      {solved ? (
        <>
          <p className="satz">„{full}“</p>
          <div className="row">
            <button type="button" className="btn soft" onClick={() => speak(full)}>
              🔊 Vorlesen
            </button>
            <button type="button" className="btn primary" onClick={onDone}>
              Weiter ➜
            </button>
          </div>
        </>
      ) : setup.order ? (
        <>
          <p>Tippe die Satzteile in der richtigen Reihenfolge an.</p>
          <p className="satz">{chosen.length ? chosen.join(' ') : '…'}</p>
          <div className="chips">
            {setup.order.map((p) => (
              <button type="button" key={p} className="chip" disabled={chosen.includes(p)} onClick={() => pickPart(p)}>
                {p}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p>Welcher Satz passt zu deiner Rechnung?</p>
          <div className="options">
            {setup.options.map((o) => (
              <button type="button" key={o.text} className="chip" onClick={() => pickOption(o)}>
                {o.text}
              </button>
            ))}
          </div>
        </>
      )}
      {why && <p className="feedback hint">🔎 {why}</p>}
    </section>
  );
}
