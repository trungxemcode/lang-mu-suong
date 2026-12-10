const SOUND_KEY = "ludo-3d-sfx-muted";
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

function noiseBurst(duration = 0.06, { gain = 0.1, filterFreq = 1600, delay = 0 } = {}) {
  const c = ensureCtx();
  if (!c) return;
  const count = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, count, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (count * 0.36));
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
      noiseBurst(0.04, { gain: 0.1, filterFreq: 1200 + i * 260, delay: i * 0.085 });
    }
    tone(250, 0.09, { type: "triangle", gain: 0.08, delay: 0.35, slideTo: 360 });
  },
  diceSix() {
    tone(523, 0.1, { type: "triangle", gain: 0.11, delay: 0.35 });
    tone(784, 0.16, { type: "triangle", gain: 0.12, delay: 0.44 });
  },
  hop(step = 0) {
    const base = 420 + (step % 6) * 45;
    tone(base, 0.055, { type: "sine", gain: 0.065, slideTo: base * 1.25 });
  },
  deploy() {
    tone(440, 0.08, { type: "triangle", gain: 0.1 });
    tone(660, 0.14, { type: "triangle", gain: 0.11, delay: 0.07 });
  },
  safeLand() {
    tone(660, 0.1, { type: "sine", gain: 0.09 });
    tone(880, 0.15, { type: "sine", gain: 0.09, delay: 0.07 });
  },
  capture() {
    noiseBurst(0.14, { gain: 0.16, filterFreq: 750 });
    tone(300, 0.14, { type: "sawtooth", gain: 0.12, slideTo: 120 });
    tone(523, 0.14, { type: "triangle", gain: 0.12, delay: 0.12 });
    tone(784, 0.2, { type: "triangle", gain: 0.13, delay: 0.2 });
  },
  homeReach() {
    [523, 659, 784, 1046].forEach((f, i) => {
      tone(f, 0.16, { type: "triangle", gain: 0.11, delay: i * 0.065 });
    });
  },
  tripleSix() {
    tone(360, 0.14, { type: "sawtooth", gain: 0.1, slideTo: 200 });
    tone(200, 0.22, { type: "triangle", gain: 0.11, delay: 0.12, slideTo: 120 });
  },
  noMove() {
    tone(320, 0.1, { type: "sine", gain: 0.07, slideTo: 240 });
  },
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      tone(f, 0.24, { type: "triangle", gain: 0.13, delay: i * 0.085 });
    });
  }
};
