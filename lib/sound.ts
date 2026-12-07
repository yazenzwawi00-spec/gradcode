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

/**
 * Soft background music for the home page: an original, gentle loop made in code (warm pad chords + a light bell
 * arpeggio, D major, ~72 BPM). It fades in after the first tap, fades out when a step opens, and obeys the sound button.
 */
const BAR = 60 / 72 * 4; // seconds per bar
const MIDI = (m: number) => 440 * 2 ** ((m - 69) / 12);
// D – Bm – G – A  (I–vi–IV–V), voiced low and close
const CHORDS = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 55, 59, 62], [45, 52, 57, 61]];
const ARP = [[74, 78, 81, 78], [71, 74, 78, 74], [67, 71, 74, 79], [69, 73, 76, 73]];
let bgGain: GainNode | null = null;
let bgTimer: ReturnType<typeof setInterval> | null = null;
let bgNext = 0, bgBar = 0;

function bgBus(c: AudioContext) {
  if (!bgGain) { bgGain = c.createGain(); bgGain.gain.value = 0.0001; bgGain.connect(master!); }
  return bgGain;
}
function pad(c: AudioContext, out: AudioNode, m: number, t: number, dur: number) {
  for (const det of [-6, 6]) {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = MIDI(m); o.detune.value = det;
    f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.3;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 1.2); g.gain.setValueAtTime(0.035, t + dur - 1); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.7);
  }
}
function bell(c: AudioContext, out: AudioNode, m: number, t: number) {
  const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
  o.type = 'sine'; o.frequency.value = MIDI(m); o2.type = 'sine'; o2.frequency.value = MIDI(m) * 2.01;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  o.connect(g); o2.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
}
function scheduleBars() {
  const c = ctx; if (!c || !bgGain) return;
  while (bgNext < c.currentTime + BAR * 1.5) {
    const k = bgBar % 4, t = bgNext;
    for (const m of CHORDS[k]) pad(c, bgGain, m, t, BAR);
    ARP[k].forEach((m, j) => bell(c, bgGain!, m, t + j * (BAR / 4) + (j % 2 ? 0.02 : 0)));
    if (bgBar % 8 === 7) bell(c, bgGain, ARP[k][0] + 12, t + BAR * 0.875);
    bgNext += BAR; bgBar++;
  }
}
export const bgm = {
  /** Start (or bring back) the home-page music with a slow fade-in. Call from a tap or after one. */
  start() {
    const c = ac(); if (!c || !master) return;
    const g = bgBus(c);
    if (!bgTimer) { bgNext = c.currentTime + 0.1; bgBar = 0; scheduleBars(); bgTimer = setInterval(scheduleBars, 400); }
    g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.55, c.currentTime + 2.5);
  },
  /** Fade out and stop (a step opened, or sound turned off). */
  stop(fade = 0.8) {
    if (!ctx || !bgGain) return;
    const c = ctx, g = bgGain;
    g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + fade);
    if (bgTimer) { clearInterval(bgTimer); bgTimer = null; }
  },
};
