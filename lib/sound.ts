'use client';
/**
 * Celebration sounds, made in code with the Web Audio API (no audio files, no copyrighted music).
 * Sounds only play after a tap (browsers block autoplay) and can be turned off; the choice is kept in `gc-sound`.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export const soundOn = () => { try { return localStorage.getItem('gc-sound') !== '0'; } catch { return true; } };
export const setSoundOn = (on: boolean) => { try { localStorage.setItem('gc-sound', on ? '1' : '0'); } catch { /* blocked */ } };

function ac() {
  if (typeof window === 'undefined' || !soundOn()) return null;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  if (!ctx) { ctx = new C(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination); }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One note with a soft attack and a natural fade. */
function note(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.5, glideTo?: number) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
/** A warm brass-like note (sawtooth through a low-pass filter). */
function brass(freq: number, at: number, dur: number, vol = 0.28) {
  const c = ac(); if (!c || !master) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2200, t + 0.08); f.frequency.linearRampToValueAtTime(1200, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, C6: 1046.5 };

export const sfx = {
  /** Ticking a task. */
  tick: () => { note(N.G5, 0, 0.12, 'sine', 0.45); note(N.C6, 0.05, 0.14, 'sine', 0.3); },
  /** Un-ticking. */
  untick: () => note(N.E5, 0, 0.1, 'sine', 0.3, N.C5),
  /** Opening a step. */
  open: () => note(N.C5, 0, 0.18, 'sine', 0.25, N.G5),
  /** Tapping something locked: a soft, low "not yet". */
  nope: () => { note(220, 0, 0.12, 'triangle', 0.3); note(196, 0.1, 0.16, 'triangle', 0.3); },
  /** A step is done: a bright rising arpeggio. */
  done: () => [N.C5, N.E5, N.G5, N.C6].forEach((f, k) => note(f, k * 0.09, 0.35, 'triangle', 0.45)),
  /** The cap is tossed to the next milestone: a whoosh up, then a chime. */
  hop: () => { note(300, 0, 0.35, 'sine', 0.2, 1400); note(N.E5, 0.33, 0.5, 'triangle', 0.35); note(N.C6, 0.33, 0.6, 'sine', 0.2); },
  /** Short original welcome fanfare (played on the first "continue" tap). */
  fanfare: () => {
    const seq: [number, number, number][] = [[N.G4, 0, 0.18], [N.G4, 0.2, 0.18], [N.C5, 0.4, 0.5], [N.E5, 0.95, 0.18], [N.D5, 1.15, 0.18], [N.E5, 1.35, 0.25], [N.G5, 1.62, 0.8]];
    seq.forEach(([f, at, d]) => brass(f, at, d));
    [N.C4, N.E4, N.G4].forEach((f) => note(f, 1.62, 0.9, 'triangle', 0.18));
  },
  /** Everything finished: a big chord. */
  graduate: () => {
    sfx.fanfare();
    [N.C5, N.E5, N.G5, N.C6].forEach((f, k) => note(f, 2.5 + k * 0.06, 1.4, 'triangle', 0.3));
  },
};
