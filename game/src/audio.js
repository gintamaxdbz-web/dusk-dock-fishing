// Tiny synthesized sound kit: no audio files, everything is WebAudio.
// Sounds start only after the first user gesture, as browsers require.

let ctx = null;
let muted = false;
let ambientNodes = null;

export function setMuted(value) {
  muted = value;
  if (muted) stopAmbient();
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freqFrom, freqTo, seconds, type, gainPeak, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

function noiseBurst(seconds, filterFreq, gainPeak, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const frames = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainPeak, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(t0);
}

export const sfx = {
  cast() { noiseBurst(0.35, 2400, 0.05); tone(700, 180, 0.3, 'sine', 0.03); },
  splash() { noiseBurst(0.4, 900, 0.12); tone(320, 90, 0.25, 'sine', 0.06); },
  nibble() { tone(880, 660, 0.09, 'sine', 0.05); },
  bite() { tone(1180, 1180, 0.12, 'square', 0.045); tone(1180, 1180, 0.12, 'square', 0.045, 0.16); noiseBurst(0.3, 1200, 0.1); },
  hook() { tone(520, 940, 0.16, 'triangle', 0.09); },
  reelClick() { noiseBurst(0.03, 4000, 0.025); },
  surge() { tone(180, 90, 0.4, 'sawtooth', 0.05); },
  snap() { noiseBurst(0.12, 5000, 0.14); tone(1400, 200, 0.2, 'square', 0.05); },
  slip() { tone(600, 240, 0.35, 'sine', 0.07); },
  catchJingle(rare) {
    const notes = rare ? [659, 784, 988, 1319, 1568] : [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, n, 0.34, 'triangle', 0.08, i * 0.11));
  },
  coin() { tone(1568, 1568, 0.09, 'square', 0.04); tone(2093, 2093, 0.22, 'square', 0.04, 0.09); },
  buy() { tone(784, 784, 0.1, 'triangle', 0.07); tone(1175, 1175, 0.2, 'triangle', 0.07, 0.1); },
  denied() { tone(220, 185, 0.22, 'square', 0.05); },
};

// Gentle looping water + a slow two-note pad, built from oscillators.
export function startAmbient() {
  if (muted || ambientNodes) return;
  const ac = ensureContext();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = 0.035;
  master.connect(ac.destination);

  const noiseFrames = ac.sampleRate * 2;
  const buffer = ac.createBuffer(1, noiseFrames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < noiseFrames; i++) {
    last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
    data[i] = last * 3;
  }
  const water = ac.createBufferSource();
  water.buffer = buffer;
  water.loop = true;
  const waterFilter = ac.createBiquadFilter();
  waterFilter.type = 'lowpass';
  waterFilter.frequency.value = 520;
  const waterGain = ac.createGain();
  waterGain.gain.value = 0.7;
  water.connect(waterFilter).connect(waterGain).connect(master);
  water.start();

  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain).connect(waterFilter.frequency);
  lfo.start();

  ambientNodes = { master, water, lfo };
}

export function stopAmbient() {
  if (!ambientNodes) return;
  try {
    ambientNodes.water.stop();
    ambientNodes.lfo.stop();
    ambientNodes.master.disconnect();
  } catch (err) { /* already stopped */ }
  ambientNodes = null;
}
