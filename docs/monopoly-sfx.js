const SOUND_KEY = "monopoly-3d-sfx-muted";
let ctx = null;
let muted = false;
try { muted = localStorage.getItem(SOUND_KEY) === "1"; } catch {}

function ensureCtx() {
  if (muted) return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, duration, { type = "triangle", gain = 0.11, delay = 0, slideTo = null } = {}) {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const amp = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
  amp.gain.setValueAtTime(0.001, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(amp).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function noiseBurst(duration = 0.07, { gain = 0.1, filterFreq = 1600, delay = 0 } = {}) {
  const c = ensureCtx();
  if (!c) return;
  const count = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, count, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (count * 0.38));
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  const amp = c.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(c.destination);
  src.start(c.currentTime + delay);
}

export const sfx = {
  isMuted: () => muted,
  toggleMute() {
    muted = !muted;
    try { localStorage.setItem(SOUND_KEY, muted ? "1" : "0"); } catch {}
    return muted;
  },
  diceRoll() {
    for (let i = 0; i < 4; i++) {
      noiseBurst(0.045, { gain: 0.11, filterFreq: 1300 + i * 280, delay: i * 0.09 });
    }
    tone(240, 0.09, { type: "triangle", gain: 0.08, delay: 0.38, slideTo: 360 });
  },
  hop() {
    tone(460, 0.055, { type: "sine", gain: 0.06, slideTo: 620 });
  },
  salary() {
    tone(523, 0.1, { type: "triangle", gain: 0.1 });
    tone(659, 0.12, { type: "triangle", gain: 0.11, delay: 0.07 });
    tone(784, 0.18, { type: "triangle", gain: 0.12, delay: 0.14 });
  },
  buy() {
    tone(440, 0.09, { type: "triangle", gain: 0.12 });
    tone(660, 0.16, { type: "triangle", gain: 0.13, delay: 0.08 });
  },
  hotel() {
    [523, 659, 784, 1046].forEach((f, i) => {
      tone(f, 0.18, { type: "triangle", gain: 0.11, delay: i * 0.07 });
    });
  },
  rent() {
    tone(880, 0.08, { type: "sine", gain: 0.11, slideTo: 1180 });
    tone(1180, 0.14, { type: "sine", gain: 0.09, delay: 0.06 });
  },
  takeover() {
    tone(260, 0.12, { type: "sawtooth", gain: 0.1, slideTo: 520 });
    tone(520, 0.22, { type: "triangle", gain: 0.14, delay: 0.1, slideTo: 780 });
  },
  jet() {
    noiseBurst(0.32, { gain: 0.13, filterFreq: 900 });
    tone(320, 0.35, { type: "sine", gain: 0.09, slideTo: 740 });
  },
  island() {
    tone(320, 0.16, { type: "sawtooth", gain: 0.1, slideTo: 140 });
    tone(160, 0.24, { type: "triangle", gain: 0.11, delay: 0.12, slideTo: 110 });
  },
  earthquake() {
    noiseBurst(0.35, { gain: 0.18, filterFreq: 240 });
    tone(95, 0.35, { type: "sawtooth", gain: 0.13, slideTo: 58 });
  },
  bankrupt() {
    [330, 277, 220, 147].forEach((f, i) => {
      tone(f, 0.22, { type: "sawtooth", gain: 0.1, delay: i * 0.11 });
    });
  },
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      tone(f, 0.24, { type: "triangle", gain: 0.13, delay: i * 0.09 });
    });
  }
};
