/**
 * Game sounds, synthesised with the Web Audio API (no audio files).
 *
 * Every function is a safe no-op without audio (tests, old browsers, blocked audio).
 * The AudioContext is created and unlocked on the first user gesture; sounds played
 * before that are dropped, never queued.
 *
 * When to play what:
 *   tap()            any button press (chips, Hüpf!, Weiter)
 *   hop(size)        the frog takes off; size = jump size 1..90
 *   land()           the frog lands on the line (not on a ten)
 *   splash()         the frog lands on a lily pad (multiple of ten), instead of land()
 *   wrong()          a wrong landing number
 *   snap()           the frog reaches the result and catches the fly
 *   star(n)          star n = 1, 2, 3 appears, in turn (about 0.25 s apart)
 *   win()            after the stars, task solved
 *   animal()         a new animal moves into the pond (about 1.6 s)
 *   tired()          six jumps without the fly, the frog is tired
 *   animalTap(i)     she taps animal i in the pond
 *   startAmbience() / stopAmbience()   very quiet looping pond atmosphere
 *
 * Mute: useSound() -> { muted, toggle, setMuted } for a speaker button; also
 * isMuted(), setMuted(m), toggleMuted(). Persisted in localStorage, silences ambience too.
 *
 * For verification: SOUNDS lists each effect as a pure function that schedules nodes
 * on any BaseAudioContext; renderOffline() and analyse() render and measure them.
 */
import { useSyncExternalStore } from 'react';

/** Schedules a sound at time t on ctx into out; returns when it has ended (seconds). */
export type Fx = (ctx: BaseAudioContext, out: AudioNode, t: number, arg: number) => number;

// ---------- Pitch: everything sits on C major pentatonic ----------

const PENTA = [0, 2, 4, 7, 9];

/** Frequency of pentatonic step k; 0 = C4, 5 = C5, 10 = C6. */
export function note(k: number): number {
  const oct = Math.floor(k / 5);
  const semi = 12 * oct + PENTA[k - 5 * oct];
  return 261.63 * 2 ** (semi / 12);
}

// ---------- Building blocks ----------

/** Linear attack, optional hold, exponential decay to -60 dB, then a short linear fade to 0. */
function envelope(p: AudioParam, t: number, a: number, peak: number, d: number, hold = 0): number {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) p.setValueAtTime(peak, t + a + hold);
  p.exponentialRampToValueAtTime(peak * 0.001, t + a + hold + d);
  p.linearRampToValueAtTime(0, t + a + hold + d + 0.01);
  return t + a + hold + d + 0.02;
}

/** Disconnects all nodes once the source has stopped. */
function cleanup(src: AudioScheduledSourceNode, nodes: AudioNode[]) {
  src.onended = () => nodes.forEach((n) => n.disconnect());
}

interface ToneOpts {
  f: number;
  t: number;
  d: number;
  g: number;
  type?: OscillatorType;
  /** Glide to this frequency over `glide` seconds (default d). */
  f2?: number;
  glide?: number;
  a?: number;
  hold?: number;
  /** Lowpass cutoff, for softer saw or triangle waves. */
  lp?: number;
}

function tone(ctx: BaseAudioContext, out: AudioNode, o: ToneOpts): number {
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, o.t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, o.t + (o.glide ?? o.d));
  const g = ctx.createGain();
  const end = envelope(g.gain, o.t, o.a ?? 0.005, o.g, o.d, o.hold);
  const nodes: AudioNode[] = [osc, g];
  if (o.lp) {
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = o.lp;
    osc.connect(lp).connect(g);
    nodes.push(lp);
  } else osc.connect(g);
  g.connect(out);
  osc.start(o.t);
  osc.stop(end);
  cleanup(osc, nodes);
  return end;
}

/** Deterministic random numbers, so offline renders are reproducible. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseBuffers.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = b.getChannelData(0);
    const r = rng(7);
    for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1;
    noiseBuffers.set(ctx, b);
  }
  return b;
}

interface NoiseOpts {
  t: number;
  d: number;
  g: number;
  a?: number;
  hold?: number;
  filter: BiquadFilterType;
  f: number;
  f2?: number;
  q?: number;
}

function noise(ctx: BaseAudioContext, out: AudioNode, o: NoiseOpts): number {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = o.filter;
  filt.Q.value = o.q ?? 1;
  filt.frequency.setValueAtTime(o.f, o.t);
  if (o.f2) filt.frequency.exponentialRampToValueAtTime(o.f2, o.t + (o.a ?? 0.005) + (o.hold ?? 0) + o.d);
  const g = ctx.createGain();
  const end = envelope(g.gain, o.t, o.a ?? 0.005, o.g, o.d, o.hold);
  src.connect(filt).connect(g).connect(out);
  src.start(o.t, Math.random());
  src.stop(end);
  cleanup(src, [src, filt, g]);
  return end;
}

/** Bell: a few harmonic partials, the higher ones dying faster. */
function bell(ctx: BaseAudioContext, out: AudioNode, f: number, t: number, g: number, d: number): number {
  const parts: [number, number, number][] = [
    [1, 1, 1],
    [2, 0.3, 0.6],
    [3, 0.12, 0.4],
    [4.2, 0.05, 0.25],
  ];
  let end = t;
  for (const [mul, gain, dec] of parts) end = Math.max(end, tone(ctx, out, { f: f * mul, t, a: 0.004, d: d * dec, g: g * gain }));
  return end;
}

/** Soft brass: two slightly detuned saws through a lowpass that opens on the attack. */
function brass(ctx: BaseAudioContext, out: AudioNode, f: number, t: number, hold: number, g: number): number {
  const lp = ctx.createBiquadFilter();
  lp.frequency.setValueAtTime(f * 1.5, t);
  lp.frequency.linearRampToValueAtTime(f * 4, t + 0.04);
  lp.frequency.exponentialRampToValueAtTime(f * 2, t + 0.04 + hold + 0.2);
  const amp = ctx.createGain();
  const end = envelope(amp.gain, t, 0.025, g, 0.25, hold);
  lp.connect(amp).connect(out);
  const nodes: AudioNode[] = [lp, amp];
  let last: OscillatorNode | undefined;
  for (const detune of [-6, 6]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    osc.detune.value = detune;
    osc.connect(lp);
    osc.start(t);
    osc.stop(end);
    nodes.push(osc);
    last = osc;
  }
  if (last) cleanup(last, nodes);
  return end;
}

// ---------- The sounds ----------

const tapFx: Fx = (ctx, out, t) =>
  Math.max(
    tone(ctx, out, { f: note(10), f2: note(8), glide: 0.05, t, a: 0.003, d: 0.07, g: 0.18 }),
    tone(ctx, out, { f: note(5), t, a: 0.003, d: 0.06, g: 0.08 }),
  );

const hopFx: Fx = (ctx, out, t, size) => {
  const s = Math.min(1, Math.max(0, Math.log(Math.max(1, size)) / Math.log(90)));
  const dur = 0.18 + 0.32 * s;
  const f0 = note(3 - Math.round(2 * s));
  const f1 = note(5 + Math.round(5 * s));
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55);
  // The "boing": a fast wobble of the pitch that fades out.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 13 + 4 * s;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(f1 * 0.07, t + dur * 0.4);
  depth.gain.exponentialRampToValueAtTime(f1 * 0.005, t + dur);
  lfo.connect(depth).connect(osc.frequency);
  const lp = ctx.createBiquadFilter();
  lp.frequency.value = 2400;
  const g = ctx.createGain();
  const end = envelope(g.gain, t, 0.012, 0.32, dur * 0.7, dur * 0.25);
  osc.connect(lp).connect(g).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(end);
  lfo.stop(end);
  cleanup(osc, [osc, lfo, depth, lp, g]);
  const body = tone(ctx, out, { f: f0 / 2, f2: f1 / 2, glide: dur * 0.55, t, a: 0.012, d: dur * 0.6, g: 0.12 });
  return Math.max(end, body);
};

const landFx: Fx = (ctx, out, t) =>
  Math.max(
    tone(ctx, out, { f: note(5), f2: 110, glide: 0.08, t, a: 0.004, d: 0.12, g: 0.35 }),
    noise(ctx, out, { filter: 'lowpass', f: 900, t, a: 0.003, d: 0.06, g: 0.1 }),
  );

const splashFx: Fx = (ctx, out, t) => {
  const r = rng(3);
  let end = noise(ctx, out, { filter: 'bandpass', f: 3000, f2: 500, q: 0.8, t, a: 0.01, d: 0.45, g: 0.5 });
  end = Math.max(end, noise(ctx, out, { filter: 'lowpass', f: 700, t, a: 0.005, d: 0.2, g: 0.18 }));
  for (let i = 0; i < 6; i++) {
    const f = note(10 + Math.floor(r() * 5));
    const at = t + 0.06 + r() * 0.42;
    end = Math.max(end, tone(ctx, out, { f, f2: f * 1.5, glide: 0.04, t: at, a: 0.002, d: 0.07, g: 0.1 + 0.04 * r() }));
  }
  return end;
};

const wrongFx: Fx = (ctx, out, t) =>
  Math.max(
    tone(ctx, out, { f: note(-2), f2: note(3), glide: 0.1, t, a: 0.008, d: 0.14, g: 0.38 }),
    tone(ctx, out, { f: note(-3), f2: note(2), glide: 0.12, t: t + 0.16, a: 0.008, d: 0.18, g: 0.32 }),
  );

const snapFx: Fx = (ctx, out, t) => {
  // Tongue zip up, then a gulp down.
  let end = noise(ctx, out, { filter: 'bandpass', f: 800, f2: 5000, q: 4, t, a: 0.005, d: 0.08, g: 0.3 });
  end = Math.max(end, tone(ctx, out, { f: 400, f2: 2000, glide: 0.06, t, a: 0.005, d: 0.08, g: 0.1 }));
  end = Math.max(end, tone(ctx, out, { f: note(5), f2: 160, glide: 0.1, t: t + 0.12, a: 0.006, d: 0.16, g: 0.38 }));
  return end;
};

const starFx: Fx = (ctx, out, t, n) => {
  const step = [8, 10, 12][Math.min(2, Math.max(0, Math.round(n) - 1))];
  return Math.max(bell(ctx, out, note(step), t, 0.22, 0.7), bell(ctx, out, note(step + 5), t + 0.06, 0.05, 0.4));
};

const winFx: Fx = (ctx, out, t) => {
  let end = t;
  [5, 7, 8].forEach((k, i) => {
    end = Math.max(end, tone(ctx, out, { type: 'triangle', f: note(k), t: t + i * 0.1, a: 0.006, d: 0.25, g: 0.2, lp: 3000 }));
  });
  const last = t + 0.3;
  end = Math.max(end, tone(ctx, out, { type: 'triangle', f: note(10), t: last, a: 0.006, hold: 0.1, d: 0.5, g: 0.2, lp: 3000 }));
  end = Math.max(end, bell(ctx, out, note(15), last, 0.05, 0.5));
  for (const k of [7, 8]) end = Math.max(end, tone(ctx, out, { f: note(k), t: last, a: 0.01, hold: 0.1, d: 0.45, g: 0.06 }));
  return end;
};

const animalFx: Fx = (ctx, out, t) => {
  let end = t;
  // Pickup G C E, a held G, then E G and a long C on top of a chord.
  const melody: [number, number, number][] = [
    [3, 0, 0.04],
    [5, 0.12, 0.04],
    [7, 0.24, 0.04],
    [8, 0.36, 0.2],
    [7, 0.68, 0.03],
    [8, 0.8, 0.03],
  ];
  for (const [k, at, hold] of melody) {
    end = Math.max(end, brass(ctx, out, note(k), t + at, hold, 0.13));
    end = Math.max(end, tone(ctx, out, { f: note(k + 5), t: t + at, a: 0.005, d: 0.2 + hold, g: 0.04 }));
  }
  const top = t + 0.92;
  end = Math.max(end, brass(ctx, out, note(10), top, 0.35, 0.13));
  for (const k of [0, 3, 5, 7]) end = Math.max(end, brass(ctx, out, note(k), top, 0.35, 0.045));
  end = Math.max(end, tone(ctx, out, { f: note(-5), f2: 98, glide: 0.25, t: top, a: 0.005, d: 0.35, g: 0.25 }));
  [15, 13, 12, 10, 13, 15].forEach((k, i) => {
    end = Math.max(end, bell(ctx, out, note(k), top + 0.08 + i * 0.07, 0.05, 0.3));
  });
  return end;
};

const tiredFx: Fx = (ctx, out, t) => {
  // A yawn: a saw voice through a formant that moves from "ah" to "oh" while the pitch slides down.
  const dur = 1.1;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(note(3), t);
  osc.frequency.linearRampToValueAtTime(note(4), t + 0.18);
  osc.frequency.exponentialRampToValueAtTime(note(-5), t + dur);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5;
  const vibDepth = ctx.createGain();
  vibDepth.gain.value = 4;
  vib.connect(vibDepth).connect(osc.frequency);
  const formant = ctx.createBiquadFilter();
  formant.type = 'bandpass';
  formant.Q.value = 2.5;
  formant.frequency.setValueAtTime(900, t);
  formant.frequency.exponentialRampToValueAtTime(380, t + dur);
  const lp = ctx.createBiquadFilter();
  lp.frequency.value = 1600;
  const g = ctx.createGain();
  const end = envelope(g.gain, t, 0.15, 0.6, 0.6, 0.4);
  osc.connect(formant).connect(lp).connect(g).connect(out);
  osc.start(t);
  vib.start(t);
  osc.stop(end);
  vib.stop(end);
  cleanup(osc, [osc, vib, vibDepth, formant, lp, g]);
  return end;
};

const animalTapFx: Fx = (ctx, out, t, i) => {
  const n = Math.abs(Math.round(i));
  const step = 10 + ((n * 2) % 5);
  const chirps = 1 + (n % 3);
  const gap = 0.07 + (n % 2) * 0.03;
  const down = n % 4 === 3;
  let end = t;
  for (let c = 0; c < chirps; c++) {
    const f = note(step - 1);
    const f2 = note(step);
    end = Math.max(
      end,
      tone(ctx, out, {
        type: n % 2 ? 'triangle' : 'sine',
        f: down ? f2 : f,
        f2: down ? f : f2,
        glide: 0.04,
        t: t + c * gap,
        a: 0.003,
        d: 0.08,
        g: 0.18,
      }),
    );
  }
  return end;
};

// Pond events for the ambience; very quiet.
const pondDropFx: Fx = (ctx, out, t) => tone(ctx, out, { f: note(9), f2: note(14), glide: 0.03, t, a: 0.002, d: 0.06, g: 0.05 });

const pondCricketFx: Fx = (ctx, out, t) => {
  let end = t;
  for (let c = 0; c < 3; c++)
    for (let p = 0; p < 4; p++) end = Math.max(end, tone(ctx, out, { f: 4200, t: t + c * 0.22 + p * 0.025, a: 0.003, d: 0.012, g: 0.02 }));
  return end;
};

const pondBirdFx: Fx = (ctx, out, t) =>
  Math.max(
    tone(ctx, out, { f: note(13), f2: note(15), glide: 0.06, t, a: 0.005, d: 0.08, g: 0.03 }),
    tone(ctx, out, { f: note(14), f2: note(16), glide: 0.06, t: t + 0.13, a: 0.005, d: 0.1, g: 0.03 }),
  );

/** Quiet water bed; returns a function that fades it out. */
function ambienceBed(ctx: BaseAudioContext, out: AudioNode, t: number): (at: number) => void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.frequency.value = 450;
  // A slow swell, like gentle waves.
  const mod = ctx.createGain();
  mod.gain.value = 1;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.35;
  lfo.connect(lfoDepth).connect(mod.gain);
  const fade = ctx.createGain();
  fade.gain.setValueAtTime(0, t);
  fade.gain.linearRampToValueAtTime(0.08, t + 1.5);
  src.connect(lp).connect(mod).connect(fade).connect(out);
  src.start(t);
  lfo.start(t);
  cleanup(src, [src, lp, mod, lfo, lfoDepth, fade]);
  return (at) => {
    const p = fade.gain;
    // Hold the current value (also mid fade-in), then glide to silence.
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at);
    else p.cancelScheduledValues(at);
    p.setTargetAtTime(0, at, 0.12);
    src.stop(at + 1);
    lfo.stop(at + 1);
  };
}

/** Each sound as a pure effect, with its argument range for the audition page. */
export const SOUNDS: Record<string, { fx: Fx; arg?: { label: string; min: number; max: number; value: number } }> = {
  tap: { fx: tapFx },
  hop: { fx: hopFx, arg: { label: 'Sprung', min: 1, max: 90, value: 10 } },
  land: { fx: landFx },
  splash: { fx: splashFx },
  wrong: { fx: wrongFx },
  snap: { fx: snapFx },
  star: { fx: starFx, arg: { label: 'Stern', min: 1, max: 3, value: 1 } },
  win: { fx: winFx },
  animal: { fx: animalFx },
  tired: { fx: tiredFx },
  animalTap: { fx: animalTapFx, arg: { label: 'Tier', min: 0, max: 19, value: 0 } },
  pondDrop: { fx: pondDropFx },
  pondCricket: { fx: pondCricketFx },
  pondBird: { fx: pondBirdFx },
};

// ---------- Master bus ----------

const VOLUME = 0.8;

/** Volume, then a compressor acting as a limiter so overlapping sounds never clip. */
function createMaster(ctx: BaseAudioContext, dest: AudioNode): GainNode {
  const input = ctx.createGain();
  input.gain.value = VOLUME;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -6;
  comp.knee.value = 4;
  comp.ratio.value = 16;
  comp.attack.value = 0.002;
  comp.release.value = 0.15;
  input.connect(comp).connect(dest);
  return input;
}

// ---------- Offline rendering and measuring ----------

type OfflineCtor = new (channels: number, length: number, sampleRate: number) => OfflineAudioContext;

function offlineCtor(): OfflineCtor | undefined {
  const g = globalThis as unknown as { OfflineAudioContext?: OfflineCtor; webkitOfflineAudioContext?: OfflineCtor };
  return g.OfflineAudioContext ?? g.webkitOfflineAudioContext;
}

/** Pre-roll so the compressor is settled (it starts in a squashed state), cut from the result. */
const PRE_ROLL = 0.5;

/** Renders an effect through the master bus; null without Web Audio. */
export async function renderOffline(
  fx: Fx,
  arg = 0,
  seconds = 2.5,
  sampleRate = 44100,
): Promise<{ samples: Float32Array; sampleRate: number; declared: number } | null> {
  const Ctor = offlineCtor();
  if (!Ctor) return null;
  try {
    const ctx = new Ctor(1, Math.ceil((PRE_ROLL + seconds) * sampleRate), sampleRate);
    const out = createMaster(ctx, ctx.destination);
    const declared = fx(ctx, out, PRE_ROLL, arg) - PRE_ROLL;
    const buf = await ctx.startRendering();
    return { samples: buf.getChannelData(0).slice(Math.round(PRE_ROLL * sampleRate)), sampleRate, declared };
  } catch {
    return null;
  }
}

export interface Stats {
  peak: number;
  /** RMS over the audible part. */
  rms: number;
  /** Until the signal stays below -60 dB. */
  duration: number;
  /** Largest sample in the first and last 0.25 ms of non-zero signal; large values mean a click. */
  startAbs: number;
  endAbs: number;
}

export function analyse(samples: Float32Array, sampleRate: number): Stats {
  let peak = 0;
  let first = -1;
  let last = -1;
  let audible = -1;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i]);
    if (v > peak) peak = v;
    if (v > 1e-6) {
      if (first < 0) first = i;
      last = i;
    }
    if (v > 0.001) audible = i;
  }
  if (first < 0) return { peak: 0, rms: 0, duration: 0, startAbs: 0, endAbs: 0 };
  let sum = 0;
  for (let i = first; i <= audible; i++) sum += samples[i] * samples[i];
  const w = Math.max(1, Math.round(sampleRate * 0.00025));
  let startAbs = 0;
  let endAbs = 0;
  for (let i = first; i < Math.min(first + w, samples.length); i++) startAbs = Math.max(startAbs, Math.abs(samples[i]));
  for (let i = Math.max(0, last - w); i <= last; i++) endAbs = Math.max(endAbs, Math.abs(samples[i]));
  return {
    peak,
    rms: Math.sqrt(sum / Math.max(1, audible - first + 1)),
    duration: (audible + 1) / sampleRate,
    startAbs,
    endAbs,
  };
}

/** Ambience bed with a few pond events, for offline auditioning. */
export const ambienceDemo: Fx = (ctx, out, t) => {
  const stop = ambienceBed(ctx, out, t);
  pondDropFx(ctx, out, t + 1.2, 0);
  pondCricketFx(ctx, out, t + 2.2, 0);
  pondBirdFx(ctx, out, t + 3.6, 0);
  pondDropFx(ctx, out, t + 4.3, 0);
  stop(t + 4.8);
  return t + 5.8;
};

// ---------- Live context, unlock and mute ----------

type Ctor = new () => AudioContext;
const AC: Ctor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }).AudioContext ??
      (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext);

let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let resumeAt = -1e9;

const KEY = 'rechenstrich-trainer-ton';
let muted = readMuted();
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'aus';
  } catch {
    return false;
  }
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Creates or resumes the context; must run inside a user gesture to work on iOS. */
export function unlockAudio() {
  if (!AC) return;
  try {
    if (!ctx) {
      ctx = new AC();
      bus = createMaster(ctx, ctx.destination);
      bus.gain.value = muted ? 0 : VOLUME;
      ctx.onstatechange = syncAmbience;
    }
    if (ctx.state !== 'running') {
      resumeAt = now();
      ctx.resume().catch(() => {});
      // Old iOS only unlocks after a buffer was started inside the gesture.
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
      cleanup(s, [s]);
    }
  } catch {
    // Audio blocked or unsupported: stay silent.
  }
}

if (AC) {
  // Keep listening: iOS can interrupt the context (calls, other apps) and needs a new gesture.
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  });
}

/** Ready to play now? A context still resuming in the current gesture counts, nothing older (no bursts). */
function live(): { ctx: AudioContext; out: GainNode } | null {
  if (!ctx || !bus || muted) return null;
  if (ctx.state === 'running' || (ctx.state === 'suspended' && now() - resumeAt < 250)) return { ctx, out: bus };
  return null;
}

function play(fx: Fx, arg = 0) {
  const l = live();
  if (!l) return;
  try {
    fx(l.ctx, l.out, l.ctx.currentTime + 0.01, arg);
  } catch {
    // Never let a sound break the game.
  }
}

export const tap = () => play(tapFx);
export const hop = (size: number) => play(hopFx, size);
export const land = () => play(landFx);
export const splash = () => play(splashFx);
export const wrong = () => play(wrongFx);
export const snap = () => play(snapFx);
export const star = (n: number) => play(starFx, n);
export const win = () => play(winFx);
export const animal = () => play(animalFx);
export const tired = () => play(tiredFx);
export const animalTap = (i: number) => play(animalTapFx, i);

// ---------- Ambience ----------

let ambWanted = false;
let amb: (() => void) | null = null;

export function startAmbience() {
  ambWanted = true;
  syncAmbience();
}

export function stopAmbience() {
  ambWanted = false;
  syncAmbience();
}

function syncAmbience() {
  const on = ambWanted && !muted && !!ctx && !!bus && ctx.state === 'running';
  try {
    if (on && !amb) amb = runAmbience(ctx!, bus!);
    else if (!on && amb) {
      amb();
      amb = null;
    }
  } catch {
    amb = null;
  }
}

function runAmbience(c: AudioContext, out: AudioNode): () => void {
  const stopBed = ambienceBed(c, out, c.currentTime + 0.05);
  const events = [pondDropFx, pondDropFx, pondCricketFx, pondBirdFx];
  let timer: ReturnType<typeof setTimeout>;
  const next = () => {
    timer = setTimeout(() => {
      if (c.state === 'running') events[Math.floor(Math.random() * events.length)](c, out, c.currentTime + 0.05, 0);
      next();
    }, 2000 + Math.random() * 4000);
  };
  next();
  return () => {
    clearTimeout(timer);
    stopBed(c.currentTime);
  };
}

// ---------- Mute ----------

export const isMuted = () => muted;

export function setMuted(m: boolean) {
  if (m === muted) return;
  muted = m;
  try {
    localStorage.setItem(KEY, m ? 'aus' : 'an');
  } catch {
    // Private mode or no storage: mute just for this visit.
  }
  try {
    if (ctx && bus) bus.gain.setTargetAtTime(m ? 0 : VOLUME, ctx.currentTime, 0.02);
  } catch {
    // ignore
  }
  syncAmbience();
  listeners.forEach((l) => l());
}

export const toggleMuted = () => setMuted(!muted);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Muted state and a toggle, for a speaker button. */
export function useSound() {
  const m = useSyncExternalStore(subscribe, isMuted, isMuted);
  return { muted: m, toggle: toggleMuted, setMuted };
}
