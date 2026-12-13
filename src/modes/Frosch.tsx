import { useEffect, useRef, useState } from 'react';
import { checkLandung } from '../core/check';
import { allowed, jumpSizes, landingOptions, lilyPads, MAX_JUMPS, pondState, STARS_PER_ANIMAL, starsFor } from '../core/frosch';
import { generateTask } from '../core/generator';
import { classifyJumps, fmtDelta, fmtTask, helperParts, opSymbol, sign, STRATEGY_NAME } from '../core/strategy';
import type { Finding, MistakeId, Solution } from '../core/types';
import { Frog, Star } from '../game/art';
import * as sound from '../game/sound';
import { Szene, type SzeneHandle } from '../game/Szene';
import { Teich } from '../game/Teich';
import { animalAt, AnimalIcon } from '../game/tiere';
import '../game/frosch.css';
import { difficultyFor, useSession } from '../session';

const clamp = (n: number) => Math.max(0, Math.min(100, n));

interface Win {
  jumps: number[];
  stars: 1 | 2 | 3;
  /** Stars that are new for the pond (a replay only counts what is better). */
  gained: number;
  /** Index of the animal that just moved in. */
  animal?: number;
}

export function Frosch() {
  const { progress, rng, opPref, record, addSterne } = useSession();
  const make = () => generateTask(rng, { op: opPref, strategy: 'mix', difficulty: difficultyFor(progress.level.frosch ?? 0) });
  const [state, setState] = useState(() => ({ n: 0, tries: 0, sol: make(), best: 0, mistakes: [] as MistakeId[], win: undefined as Win | undefined }));
  // Gained stars not shown yet (they arrive one by one), and whether the new animal is being celebrated.
  const [hold, setHold] = useState(0);
  const [party, setParty] = useState(false);

  useEffect(() => {
    sound.startAmbience();
    return () => sound.stopAmbience();
  }, []);

  const onWin = (jumps: number[]) => {
    const stars = starsFor(state.sol.task.a, jumps);
    const gained = Math.max(0, stars - state.best);
    // Only the first time she reaches the fly counts for the Lernstand.
    if (state.best === 0) record({ mode: 'frosch', ok: state.mistakes.length === 0, mistakes: [...new Set(state.mistakes)], tags: [] });
    if (gained) addSterne(gained);
    const animals = pondState(progress.sterne + gained).animals;
    const moved = animals > pondState(progress.sterne).animals;
    setHold(gained);
    setParty(false);
    setState((s) => ({ ...s, best: Math.max(s.best, stars), win: { jumps, stars, gained, animal: moved ? animals - 1 : undefined } }));
  };

  const shown = progress.sterne - hold;
  // Until the celebration starts, the pond waits just below the new animal.
  const waiting = state.win?.animal !== undefined && !party;
  const teich = waiting ? Math.min(shown, (state.win!.animal! + 1) * STARS_PER_ANIMAL - 1) : shown;
  const settle = () => {
    setHold(0);
    setParty(false);
  };

  return (
    <div className="mode frosch">
      <header className="mode-head">
        <h2>Hüpf mit dem Frosch zur Fliege!</h2>
      </header>
      <p className="auftrag">Je weniger Sprünge, desto mehr Sterne. Ein Halt auf einem Zehner ist eine Seerose – der ist geschenkt.</p>
      <FroschTask
        key={`${state.n}-${state.tries}`}
        sol={state.sol}
        win={state.win}
        sterne={shown}
        onMistake={(m) => setState((s) => ({ ...s, mistakes: [...s.mistakes, m] }))}
        onWin={onWin}
        onStar={() => setHold((h) => Math.max(0, h - 1))}
        onParty={() => setParty(true)}
        onAgain={() => {
          settle();
          setState((s) => ({ ...s, tries: s.tries + 1, win: undefined }));
        }}
        onNext={() => {
          settle();
          setState((s) => ({ n: s.n + 1, tries: 0, sol: make(), best: 0, mistakes: [], win: undefined }));
        }}
      />
      <Teich sterne={teich} neu={party} onTap={sound.animalTap} />
    </div>
  );
}

interface TaskProps {
  sol: Solution;
  win?: Win;
  sterne: number;
  onMistake(m: MistakeId): void;
  onWin(jumps: number[]): void;
  onStar(): void;
  onParty(): void;
  onAgain(): void;
  onNext(): void;
}

function FroschTask({ sol, win, sterne, onMistake, onWin, onStar, onParty, onAgain, onNext }: TaskProps) {
  const { rng } = useSession();
  const { task, result } = sol;
  const s = sign(task.op);
  const scene = useRef<SzeneHandle>(null);
  const [jumps, setJumps] = useState<number[]>([]);
  // The jump she chose but has not calculated yet, and the numbers on offer for it.
  const [pending, setPending] = useState<number | null>(null);
  const [options, setOptions] = useState<number[]>([]);
  const [used, setUsed] = useState<number[]>([]);
  const [hit, setHit] = useState<number | null>(null);
  const [dir, setDir] = useState<1 | -1>(s);
  const [finding, setFinding] = useState<Finding | null>(null);
  const [busy, setBusy] = useState(false);
  // The frog is on the fly's number and about to eat it.
  const [caught, setCaught] = useState(false);
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const card = useRef<HTMLElement>(null);

  // A new task starts with the pond in view.
  useEffect(() => {
    const el = card.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }, []);

  const current = task.a + jumps.reduce((a, b) => a + b, 0);
  const moved = (current - task.a) * s;
  const tired = !win && !busy && !caught && pending === null && jumps.length >= MAX_JUMPS;
  const pads = lilyPads(task.a, jumps);
  const sizes = jumpSizes(task);

  // Scale: start number sits near the right for minus, near the left for plus.
  const far = clamp(task.a + s * (helperParts(task).round + 3));
  const near = clamp(task.a - s * 8);

  const pick = (size: number) => {
    if (busy) return;
    sound.tap();
    const delta = dir * size;
    setPending(delta);
    setOptions(landingOptions(rng, current, delta));
    setUsed([]);
    setFinding(null);
  };

  const answer = async (n: number) => {
    if (busy || pending === null || !scene.current) return;
    sound.tap();
    const x = checkLandung(current, pending, n);
    setBusy(true);
    if (x) {
      setUsed((u) => [...u, n]);
      setFinding(x);
      onMistake(x.mistake);
      await scene.current.oops();
      setBusy(false);
      return;
    }
    setFinding(null);
    setHit(n);
    const next = [...jumps, pending];
    const final = n === result;
    await scene.current.hop(pending, {
      final,
      onLand: () => {
        setCaught(final);
        setJumps(next);
        setPending(null);
        setHit(null);
      },
    });
    if (final) {
      await scene.current?.catchFly();
      onWinRef.current(next);
      return;
    }
    if (next.length >= MAX_JUMPS) sound.tired();
    setBusy(false);
  };

  const mood = win ? 'happy' : tired ? 'sleep' : 'idle';

  return (
    <>
      <section className="fr-card" ref={card}>
        <div className="fr-bar">
          <StarCounter value={sterne} />
          <p className="fr-aufgabe" aria-live="polite">
            {fmtTask(task)} = <span className={win ? 'fr-ergebnis' : 'fr-ergebnis leer'}>{win ? result : '?'}</span>
          </p>
          <SoundButton />
        </div>
        <Szene
          ref={scene}
          start={task.a}
          result={result}
          domain={[far, near, result]}
          jumps={jumps}
          pending={pending}
          pads={pads}
          mood={mood}
          fly={!win}
        />
        <div className="fr-stand">
          <p>
            {win ? (
              <>Geschafft! Die Fliege ist gefangen.</>
            ) : moved > task.b ? (
              <>
                <b className="warn">An der Fliege vorbei!</b> Schon <b>{moved}</b> gehüpft, sie ist nur <b>{task.b}</b> weit weg.
              </>
            ) : moved > 0 ? (
              <>
                Schon <b>{moved}</b> gehüpft. Die Fliege ist <b>{task.b}</b> weit weg.
              </>
            ) : (
              <>
                Die Fliege ist <b>{task.b}</b> weit weg.
              </>
            )}
          </p>
          <span className="fr-pips" role="img" aria-label={`${jumps.length} von ${MAX_JUMPS} Sprüngen`}>
            {Array.from({ length: MAX_JUMPS }, (_, i) => (
              <i key={i} className={i < jumps.length ? 'on' : ''} />
            ))}
          </span>
        </div>
      </section>

      {!win && caught && (
        <section className="fr-panel fr-schnapp" aria-live="polite">
          Schnapp!
        </section>
      )}

      {!win && !caught && !tired && pending === null && (
        <section className={`fr-panel ${busy ? 'locked' : ''}`}>
          <p className="fr-frage">
            {jumps.length > 0 && current % 10 === 0 && (
              <b className="fr-seerose">{pads.length === 1 ? 'Platsch, eine Seerose! Dieser Sprung ist geschenkt. ' : 'Noch eine Seerose! '}</b>
            )}
            <b>Sprung {jumps.length + 1}:</b> Wie weit hüpft der Frosch?
          </p>
          <div className="fr-dirs" role="group" aria-label="Richtung">
            <button type="button" className={`fr-dir back ${dir < 0 ? 'on' : ''}`} aria-pressed={dir < 0} onClick={() => (sound.tap(), setDir(-1))}>
              ← zurück
            </button>
            <button type="button" className={`fr-dir fwd ${dir > 0 ? 'on' : ''}`} aria-pressed={dir > 0} onClick={() => (sound.tap(), setDir(1))}>
              vor →
            </button>
          </div>
          {[sizes.tens, sizes.ones].map((list, row) => (
            <div key={row} className="fr-sizes">
              {list.map((n) => (
                <button
                  type="button"
                  key={n}
                  className={`fr-size ${dir < 0 ? 'back' : 'fwd'}`}
                  disabled={!allowed(task, current, dir * n)}
                  aria-label={`${dir < 0 ? 'zurück' : 'vor'} ${n}`}
                  onClick={() => pick(n)}
                >
                  {fmtDelta(dir * n)}
                </button>
              ))}
            </div>
          ))}
          {jumps.length > 0 && (
            <button type="button" className="fr-klein" onClick={() => !busy && (sound.tap(), onAgain())}>
              ↺ Von vorn
            </button>
          )}
        </section>
      )}

      {!win && pending !== null && (
        <section className={`fr-panel ${busy ? 'locked' : ''}`}>
          <p className="fr-frage">Wo landet der Frosch?</p>
          <p className="fr-gleichung">
            {current} {opSymbol(pending < 0 ? '-' : '+')} {Math.abs(pending)} = <span className="fr-ergebnis leer">?</span>
          </p>
          <div className="fr-options">
            {options.map((n) => (
              <button
                type="button"
                key={n}
                className={`fr-option ${used.includes(n) ? 'used' : ''} ${hit === n ? 'hit' : ''}`}
                disabled={used.includes(n)}
                onClick={() => answer(n)}
              >
                {n}
              </button>
            ))}
          </div>
          {finding && (
            <p className="fr-tipp" role="status">
              {finding.message}
            </p>
          )}
          <button
            type="button"
            className="fr-klein"
            onClick={() => {
              if (busy) return;
              sound.tap();
              setPending(null);
              setFinding(null);
            }}
          >
            ← Anderer Sprung
          </button>
        </section>
      )}

      {tired && (
        <section className="fr-panel fr-muede">
          <svg viewBox="-40 -62 80 66" className="fr-muede-frosch" aria-hidden="true">
            <Frog pose="sleep" />
          </svg>
          <p>Der Frosch ist müde von {MAX_JUMPS} Sprüngen. Versuch es noch einmal mit größeren Sprüngen!</p>
          <button type="button" className="fr-go" onClick={() => (sound.tap(), onAgain())}>
            ↺ Noch einmal
          </button>
        </section>
      )}

      {win && <WinCard task={sol} win={win} onStar={onStar} onParty={onParty} onAgain={onAgain} onNext={onNext} />}
    </>
  );
}

function WinCard({ task: sol, win, onStar, onParty, onAgain, onNext }: { task: Solution; win: Win } & Pick<TaskProps, 'onStar' | 'onParty' | 'onAgain' | 'onNext'>) {
  const [shown, setShown] = useState(0);
  const [party, setParty] = useState(false);
  const cb = useRef({ onStar, onParty });
  cb.current = { onStar, onParty };

  // Stars arrive one by one, then the fanfare, then the new animal.
  useEffect(() => {
    const ids: number[] = [];
    const at = (ms: number, fn: () => void) => ids.push(window.setTimeout(fn, ms));
    const first = win.stars - win.gained; // stars she already had for this task
    for (let i = 1; i <= 3; i++) {
      at(250 + i * 330, () => {
        setShown(i);
        if (i <= win.stars) sound.star(i);
        if (i > first && i <= win.stars) cb.current.onStar();
      });
    }
    at(1450, () => sound.win());
    if (win.animal !== undefined) {
      at(2100, () => {
        setParty(true);
        cb.current.onParty();
        sound.animal();
      });
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [win]);

  const ready = shown === 3;
  return (
    <section className="fr-panel fr-win" role="status">
      <div className="fr-win-stars" role="img" aria-label={`${win.stars} von 3 Sternen`}>
        {[1, 2, 3].map((i) => (
          <svg key={i} viewBox="-16 -16 32 32" className={`fr-win-star ${i <= shown ? 'da' : ''} ${i === 2 ? 'mitte' : ''}`}>
            {i <= shown && (
              <g className="fr-star-pop">
                <Star filled={i <= win.stars} />
              </g>
            )}
          </svg>
        ))}
      </div>
      <p className="fr-win-titel">
        <b>Schnapp!</b> {fmtTask(sol.task)} = {sol.result}
      </p>
      <p className="fr-win-text">
        {win.stars === 3
          ? win.jumps.length === 2
            ? 'Nur 2 Sprünge – besser geht es nicht!'
            : `${win.jumps.length} Sprünge, und der Halt auf der Seerose ist geschenkt. Super!`
          : `Du hast ${win.jumps.length} Sprünge gebraucht. Schaffst du es mit weniger?`}{' '}
        So hast du gerechnet: {STRATEGY_NAME[classifyJumps(win.jumps.map((delta) => ({ delta })))]}.
      </p>
      {party && win.animal !== undefined && <NewAnimal index={win.animal} />}
      <div className={`fr-win-buttons ${ready ? 'da' : ''}`}>
        {win.stars < 3 && (
          <button type="button" className="fr-go soft" disabled={!ready} onClick={() => (sound.tap(), onAgain())}>
            ↺ Noch mal für 3 Sterne
          </button>
        )}
        <button type="button" className="fr-go" disabled={!ready} onClick={() => (sound.tap(), onNext())}>
          Weiter ➜
        </button>
      </div>
    </section>
  );
}

function NewAnimal({ index }: { index: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.current?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, []);
  return (
    <div className="fr-neu" ref={box}>
      <div className="fr-konfetti" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.12}s` }} />
        ))}
      </div>
      <div className="fr-neu-bild">
        <span className="fr-neu-strahlen" aria-hidden="true" />
        <AnimalIcon index={index} size={104} />
      </div>
      <p>
        Neu in deinem Teich: <b>{animalAt(index).name}</b>!
      </p>
    </div>
  );
}

function StarCounter({ value }: { value: number }) {
  const [bump, setBump] = useState(0);
  const prev = useRef(value);
  useEffect(() => {
    if (value > prev.current) setBump((b) => b + 1);
    prev.current = value;
  }, [value]);
  return (
    <span className="fr-zaehler" title="Gesammelte Sterne" aria-label={`${value} Sterne`}>
      <svg key={bump} viewBox="-14 -14 28 28" className={bump ? 'bump' : ''} aria-hidden="true">
        <Star />
      </svg>
      <b key={`n${bump}`} className={bump ? 'bump' : ''}>
        {value}
      </b>
    </span>
  );
}

function SoundButton() {
  const { muted, toggle } = sound.useSound();
  return (
    <button type="button" className="fr-ton" onClick={toggle} aria-label={muted ? 'Ton an' : 'Ton aus'} aria-pressed={!muted}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" />
        {muted ? <path d="M16 9l5 6M21 9l-5 6" className="fr-ton-linie" /> : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" className="fr-ton-linie" />}
      </svg>
    </button>
  );
}
