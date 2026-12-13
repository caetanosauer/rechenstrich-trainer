import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as sound from './sound';

describe('without an AudioContext', () => {
  it('every sound and the ambience are safe no-ops', () => {
    expect(() => {
      sound.unlockAudio();
      sound.tap();
      sound.hop(1);
      sound.hop(90);
      sound.land();
      sound.splash();
      sound.wrong();
      sound.snap();
      [1, 2, 3].forEach(sound.star);
      sound.win();
      sound.animal();
      sound.tired();
      sound.animalTap(5);
      sound.startAmbience();
      sound.stopAmbience();
    }).not.toThrow();
  });

  it('offline rendering returns null', async () => {
    expect(await sound.renderOffline(sound.SOUNDS.tap.fx)).toBeNull();
  });

  it('mute toggles and notifies the hook', () => {
    const before = sound.isMuted();
    sound.toggleMuted();
    expect(sound.isMuted()).toBe(!before);
    sound.setMuted(before);
    expect(sound.isMuted()).toBe(before);
  });

  it('useSound renders', () => {
    const Speaker = () => createElement('span', null, sound.useSound().muted ? 'aus' : 'an');
    expect(renderToString(createElement(Speaker))).toMatch(/an|aus/);
  });
});

describe('note', () => {
  it('walks the C major pentatonic', () => {
    expect(sound.note(0)).toBeCloseTo(261.63, 1);
    expect(sound.note(3)).toBeCloseTo(392, 0); // G4
    expect(sound.note(5)).toBeCloseTo(523.25, 1);
    expect(sound.note(-1)).toBeCloseTo(220, 0); // A3
  });
});

describe('analyse', () => {
  it('measures a faded sine', () => {
    const sr = 1000;
    const x = new Float32Array(1000);
    for (let i = 0; i < 500; i++) x[i] = 0.5 * Math.sin(i / 3) * Math.sin((Math.PI * i) / 500);
    const s = sound.analyse(x, sr);
    expect(s.peak).toBeLessThanOrEqual(0.5);
    expect(s.peak).toBeGreaterThan(0.4);
    expect(s.duration).toBeGreaterThan(0.45);
    expect(s.duration).toBeLessThan(0.51);
    expect(s.startAbs).toBeLessThan(0.05);
    expect(s.endAbs).toBeLessThan(0.05);
  });
});
