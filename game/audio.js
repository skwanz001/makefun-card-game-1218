// GLASS TABLE - synthesized sound: glass chimes, card snaps, low thuds. No audio files.
'use strict';

let audioCtx = null;
let soundOn = true;

function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!soundOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(amp); amp.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!soundOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq || 1800;
  const amp = ctx.createGain(); amp.gain.value = gain || 0.15;
  src.connect(filter); filter.connect(amp); amp.connect(ctx.destination);
  src.start();
}

const SFX = {
  draw() { noiseBurst(0.08, 0.06, 2600); },
  play() { noiseBurst(0.1, 0.16, 1200); tone(392, 0.12, 'triangle', 0.08); },
  summon() { tone(523, 0.16, 'triangle', 0.1, 784); noiseBurst(0.12, 0.1, 900); },
  attack() { noiseBurst(0.14, 0.2, 700); tone(160, 0.18, 'sawtooth', 0.06, 70); },
  hurt() { tone(220, 0.2, 'square', 0.05, 110); },
  heal() { tone(659, 0.2, 'sine', 0.09, 988); },
  resonance() { tone(880, 0.25, 'sine', 0.1); setTimeout(() => tone(1318, 0.3, 'sine', 0.09), 70); },
  error() { tone(185, 0.15, 'square', 0.05); },
  turn() { tone(440, 0.12, 'triangle', 0.07); setTimeout(() => tone(587, 0.14, 'triangle', 0.07), 90); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.1), i * 150)); },
};
