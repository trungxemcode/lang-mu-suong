const SOUND_KEY = "liars-bar-sfx-muted";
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

function tone(freq, duration, { type = "triangle", gain = 0.14, delay = 0, slideTo = null } = {}) {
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

function noiseBurst(duration, { gain = 0.22, filterFreq = 900, delay = 0 } = {}) {
  const c = ensureCtx();
  if (!c) return;
  const sampleCount = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, sampleCount, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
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
  playCard() {
    noiseBurst(0.08, { gain: 0.14, filterFreq: 1800 });
    tone(220, 0.07, { type: "sine", gain: 0.08, slideTo: 150 });
  },
  rollDice() {
    for (let i = 0; i < 4; i++) {
      tone(340 + i * 70, 0.045, { type: "square", gain: 0.05, delay: i * 0.055 });
    }
  },
  callLiar() {
    tone(190, 0.16, { type: "sawtooth", gain: 0.12, slideTo: 310 });
    tone(380, 0.24, { type: "triangle", gain: 0.13, delay: 0.09, slideTo: 280 });
  },
  flipCard() {
    noiseBurst(0.07, { gain: 0.12, filterFreq: 2400 });
    tone(520, 0.11, { type: "triangle", gain: 0.09, slideTo: 680 });
  },
  revolverClick() {
    tone(1450, 0.032, { type: "square", gain: 0.16, slideTo: 520 });
    tone(880, 0.048, { type: "triangle", gain: 0.11, delay: 0.025, slideTo: 310 });
  },
  heartbeat() {
    tone(62, 0.12, { type: "sine", gain: 0.24, slideTo: 42 });
    tone(54, 0.14, { type: "sine", gain: 0.18, delay: 0.16, slideTo: 38 });
  },
  cylinderSpin() {
    [0, 0.075, 0.16, 0.26, 0.39].forEach((delay, idx) => {
      tone(1600 + idx * 90, 0.024, { type: "square", gain: 0.085, delay, slideTo: 900 });
    });
  },
  hammerCock() {
    tone(980, 0.04, { type: "triangle", gain: 0.14, slideTo: 1420 });
    tone(1620, 0.035, { type: "square", gain: 0.1, delay: 0.045, slideTo: 1100 });
  },
  reliefExhale() {
    noiseBurst(0.45, { gain: 0.09, filterFreq: 680 });
  },
  revolverBang() {
    noiseBurst(0.65, { gain: 0.56, filterFreq: 2400 });
    tone(115, 0.42, { type: "sawtooth", gain: 0.3, slideTo: 28 });
    tone(72, 0.52, { type: "sine", gain: 0.34, slideTo: 24 });
    tone(3850, 1.05, { type: "sine", gain: 0.025, delay: 0.05, slideTo: 3500 });
  },
  drinkPoison() {
    tone(320, 0.14, { type: "sine", gain: 0.11, slideTo: 520 });
    tone(480, 0.18, { type: "sine", gain: 0.1, delay: 0.12, slideTo: 240 });
  },
  devilCurse() {
    tone(110, 0.45, { type: "sawtooth", gain: 0.16, slideTo: 72 });
    tone(165, 0.45, { type: "sawtooth", gain: 0.13, delay: 0.05, slideTo: 108 });
  },
  victory() {
    [440, 554, 659, 880].forEach((f, idx) => {
      tone(f, 0.22, { type: "triangle", gain: 0.12, delay: idx * 0.11 });
    });
  }
};
