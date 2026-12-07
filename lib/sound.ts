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
  /** A crowd clapping for ~2.5 s: many short bursts of filtered noise at random moments (made in code, no recording). */
  applause: (seconds = 2.6) => {
    const c = ac(); if (!c || !master) return;
    const len = Math.floor(c.sampleRate * 0.05), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (len / 6));
    const out = c.createGain(); out.connect(master);
    const t0 = c.currentTime;
    out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(0.9, t0 + 0.35);
    out.gain.setValueAtTime(0.9, t0 + seconds * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    const claps = Math.round(seconds * 70);
    for (let k = 0; k < claps; k++) {
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1800; f.Q.value = 0.9;
      g.gain.value = 0.25 + Math.random() * 0.35;
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t0 + Math.random() * seconds);
    }
  },
  /** Everything finished: a big chord. */
  graduate: () => {
    sfx.fanfare();
    [N.C5, N.E5, N.G5, N.C6].forEach((f, k) => note(f, 2.5 + k * 0.06, 1.4, 'triangle', 0.3));
  },
};

/**
 * Upbeat background music for the home page: an original, celebratory loop made in code
 * (124 BPM, D major, I–V–vi–IV): kick + clap + hi-hats, a bouncy bass, brass stabs and a fanfare lead.
 * It fades in after the first tap, fades out when a step opens, and obeys the sound button.
 */
const BPM = 124;
const S16 = 60 / BPM / 4; // one 16th note in seconds
const MIDI = (m: number) => 440 * 2 ** ((m - 69) / 12);
// D – A – Bm – G
const ROOT = [38, 45, 47, 43];
const CHORD = [[62, 66, 69], [61, 64, 69], [62, 66, 71], [62, 67, 71]];
// Fanfare lead: [16th step, midi, length in 16ths] per bar; 8 bars, the last 4 answer the first 4
const LEAD: [number, number, number][][] = [
  [[0, 74, 2], [3, 74, 1], [4, 78, 2], [6, 81, 4], [12, 78, 2], [14, 81, 2]],
  [[0, 81, 3], [3, 79, 1], [4, 78, 2], [6, 76, 2], [8, 73, 6]],
  [[0, 74, 2], [3, 74, 1], [4, 78, 2], [6, 83, 4], [12, 81, 2], [14, 78, 2]],
  [[0, 79, 3], [3, 78, 1], [4, 76, 2], [6, 74, 2], [8, 76, 6]],
  [[0, 78, 2], [2, 81, 2], [4, 86, 6], [12, 85, 2], [14, 83, 2]],
  [[0, 81, 3], [3, 78, 1], [4, 76, 4], [8, 73, 2], [10, 76, 2], [12, 81, 4]],
  [[0, 83, 2], [2, 81, 2], [4, 78, 2], [6, 83, 4], [12, 81, 2], [14, 83, 2]],
  [[0, 86, 3], [3, 83, 1], [4, 85, 4], [8, 86, 8]],
];
let bgGain: GainNode | null = null;
let noise: AudioBuffer | null = null;
let bgTimer: ReturnType<typeof setInterval> | null = null;
let bgNext = 0, bgStep = 0;

function bgBus(c: AudioContext) {
  if (!bgGain) { bgGain = c.createGain(); bgGain.gain.value = 0.0001; bgGain.connect(master!); }
  if (!noise) { noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return bgGain;
}
function env(c: AudioContext, out: AudioNode, t: number, peak: number, dur: number, attack = 0.005) {
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g;
}
function kick(c: AudioContext, out: AudioNode, t: number) {
  const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  o.connect(env(c, out, t, 0.55, 0.22, 0.002)); o.start(t); o.stop(t + 0.25);
}
function hit(c: AudioContext, out: AudioNode, t: number, type: 'clap' | 'hat' | 'open') {
  const src = c.createBufferSource(), f = c.createBiquadFilter(); src.buffer = noise;
  if (type === 'clap') { f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8; }
  else { f.type = 'highpass'; f.frequency.value = 7000; }
  const vol = type === 'clap' ? 0.32 : type === 'open' ? 0.07 : 0.05, dur = type === 'clap' ? 0.16 : type === 'open' ? 0.18 : 0.04;
  src.connect(f); f.connect(env(c, out, t, vol, dur, 0.001)); src.start(t); src.stop(t + dur + 0.02);
  if (type === 'clap') { const s2 = c.createBufferSource(); s2.buffer = noise; const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1200; s2.connect(f2); f2.connect(env(c, out, t + 0.012, 0.22, 0.1, 0.001)); s2.start(t + 0.012); s2.stop(t + 0.15); }
}
function synth(c: AudioContext, out: AudioNode, m: number, t: number, dur: number, vol: number, cutoff: number, type: OscillatorType = 'sawtooth', detune = 0) {
  const o = c.createOscillator(), f = c.createBiquadFilter(); o.type = type; o.frequency.value = MIDI(m); o.detune.value = detune;
  f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff * 0.5, t); f.frequency.exponentialRampToValueAtTime(cutoff, t + 0.03); f.frequency.exponentialRampToValueAtTime(cutoff * 0.6, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function scheduleSteps() {
  const c = ctx; if (!c || !bgGain) return;
  const out = bgGain;
  while (bgNext < c.currentTime + 0.35) {
    const t = bgNext, st = bgStep % 16, bar = Math.floor(bgStep / 16), k = bar % 4, phrase = bar % 8;
    const intro = bgStep < 32; // first 2 bars: drums + bass only, then the brass joins
    // drums: four-on-the-floor kick, clap on 2 and 4, 8th hats, open hat on the off-beat
    if (st % 4 === 0) kick(c, out, t);
    if (st === 4 || st === 12) hit(c, out, t, 'clap');
    if (st % 2 === 0) hit(c, out, t, st % 4 === 2 ? 'open' : 'hat');
    if (phrase === 7 && st >= 12) hit(c, out, t, 'clap'); // little fill into the next loop
    // bouncy bass: root and octave on 8ths
    if (st % 2 === 0) synth(c, out, ROOT[k] + (st % 4 === 2 ? 12 : 0), t, S16 * 1.7, 0.16, 900);
    if (!intro) {
      // brass stabs on the syncopated off-beats
      if (st === 2 || st === 6 || st === 10 || st === 14 && k % 2) for (const m of CHORD[k]) { synth(c, out, m, t, S16 * 1.4, 0.045, 2600, 'sawtooth', -7); synth(c, out, m, t, S16 * 1.4, 0.045, 2600, 'sawtooth', 7); }
      // fanfare lead
      for (const [at, m, len] of LEAD[phrase]) if (at === st) { synth(c, out, m, t, S16 * len, 0.07, 3200, 'square'); synth(c, out, m - 12, t, S16 * len, 0.04, 1800, 'sawtooth'); }
    }
    bgNext += S16; bgStep++;
  }
}
export const bgm = {
  /** Start (or bring back) the home-page music with a short fade-in. Call from a tap or after one. */
  start() {
    const c = ac(); if (!c || !master) return;
    const g = bgBus(c);
    if (!bgTimer) { bgNext = c.currentTime + 0.1; bgStep = 0; scheduleSteps(); bgTimer = setInterval(scheduleSteps, 100); }
    g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.75, c.currentTime + 1.2);
  },
  /** Fade out and stop (a step opened, or sound turned off). */
  stop(fade = 0.6) {
    if (!ctx || !bgGain) return;
    const c = ctx, g = bgGain;
    g.gain.cancelScheduledValues(c.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + fade);
    if (bgTimer) { clearInterval(bgTimer); bgTimer = null; }
  },
};
