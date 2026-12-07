const SOUND_KEY = "uno-intl-sfx-muted";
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

function tone(freq, duration, { type = "triangle", gain = 0.12, delay = 0, slideTo = null } = {}) {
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

function noiseSnap(duration = 0.07, { gain = 0.14, filterFreq = 2000, delay = 0 } = {}) {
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
  deal() {
    for (let i = 0; i < 4; i++) {
      noiseSnap(0.045, { gain: 0.09, filterFreq: 1700 + i * 250, delay: i * 0.065 });
    }
  },
  playCard() {
    noiseSnap(0.06, { gain: 0.14, filterFreq: 2200 });
    tone(330, 0.08, { type: "triangle", gain: 0.1, slideTo: 520 });
  },
  drawCard() {
    noiseSnap(0.07, { gain: 0.12, filterFreq: 1500 });
    tone(260, 0.09, { type: "sine", gain: 0.08, slideTo: 340 });
  },
  skip() {
    tone(420, 0.1, { type: "sawtooth", gain: 0.09, slideTo: 180 });
    tone(190, 0.14, { type: "triangle", gain: 0.11, delay: 0.08, slideTo: 120 });
  },
  reverse() {
    tone(320, 0.1, { type: "triangle", gain: 0.1, slideTo: 540 });
    tone(540, 0.11, { type: "triangle", gain: 0.1, delay: 0.09, slideTo: 320 });
  },
  drawPenalty() {
    tone(240, 0.11, { type: "sawtooth", gain: 0.1, slideTo: 160 });
    tone(210, 0.13, { type: "sawtooth", gain: 0.1, delay: 0.1, slideTo: 130 });
  },
  wild() {
    [392, 494, 587, 784].forEach((f, idx) => {
      tone(f, 0.14, { type: "triangle", gain: 0.09, delay: idx * 0.05 });
    });
  },
  unoShout() {
    tone(587, 0.12, { type: "triangle", gain: 0.16, slideTo: 659 });
    tone(880, 0.28, { type: "triangle", gain: 0.18, delay: 0.09, slideTo: 988 });
  },
  catchPenalty() {
    tone(440, 0.12, { type: "square", gain: 0.1, slideTo: 220 });
    tone(330, 0.22, { type: "sawtooth", gain: 0.11, delay: 0.11, slideTo: 150 });
  },
  challengeStart() {
    tone(220, 0.2, { type: "sawtooth", gain: 0.12, slideTo: 330 });
    tone(330, 0.25, { type: "triangle", gain: 0.13, delay: 0.12, slideTo: 440 });
  },
  challengeGuilty() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: "triangle", gain: 0.12, delay: i * 0.08 }));
  },
  challengeInnocent() {
    tone(260, 0.18, { type: "sawtooth", gain: 0.12, slideTo: 140 });
    tone(190, 0.28, { type: "sawtooth", gain: 0.13, delay: 0.14, slideTo: 105 });
  },
  roundWin() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: "triangle", gain: 0.11, delay: i * 0.09 }));
  },
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.24, { type: "triangle", gain: 0.13, delay: i * 0.1 }));
  },
  turnPing() {
    tone(660, 0.09, { type: "sine", gain: 0.08, slideTo: 740 });
  }
};
