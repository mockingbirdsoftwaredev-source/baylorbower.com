// Every sound is synthesised on the spot. Off until the visitor turns it on.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = false;

function ac() {
  if (!on) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function env(c: AudioContext, g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function osc(type: OscillatorType, f: number, peak: number, decay: number, o: { to?: number; attack?: number; at?: number; q?: number; lp?: number } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (o.at || 0);
  const a = c.createOscillator();
  const g = c.createGain();
  a.type = type;
  a.frequency.setValueAtTime(f, t);
  if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, t + (o.attack || 0.004) + decay);
  env(c, g, t, peak, o.attack || 0.004, decay);
  let out: AudioNode = a;
  if (o.lp) {
    const b = c.createBiquadFilter();
    b.type = 'lowpass';
    b.frequency.value = o.lp;
    b.Q.value = o.q || 0.7;
    out = a.connect(b);
  }
  out.connect(g).connect(master);
  a.start(t);
  a.stop(t + decay + 0.1);
}

function noise(dur: number, peak: number, type: BiquadFilterType, f: number, q = 0.8, at = 0) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + at;
  const n = Math.floor(c.sampleRate * dur);
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  const fl = c.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = c.createGain();
  env(c, g, t, peak, 0.005, dur * 0.9);
  s.connect(fl).connect(g).connect(master);
  s.start(t);
}

/** Karplus-Strong string, rendered offline into a short buffer. */
const strings = new Map<string, AudioBuffer>();
function pluck(freq: number, peak = 0.5, damp = 0.994, at = 0) {
  const c = ac();
  if (!c || !master) return;
  const key = freq.toFixed(1) + damp;
  let buf = strings.get(key);
  if (!buf) {
    const len = Math.floor(c.sampleRate * 1.3);
    buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    const N = Math.max(2, Math.floor(c.sampleRate / freq));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let p = 0;
    for (let i = 0; i < len; i++) {
      const q = (p + 1) % N;
      d[i] = ring[p];
      ring[p] = damp * 0.5 * (ring[p] + ring[q]);
      p = q;
    }
    strings.set(key, buf);
  }
  const s = c.createBufferSource();
  s.buffer = buf;
  const g = c.createGain();
  g.gain.value = peak;
  s.connect(g).connect(master);
  s.start(c.currentTime + at);
}

export const sound = {
  get on() {
    return on;
  },
  set(v: boolean) {
    on = v;
    if (v) {
      ac();
      pluck(392, 0.35);
    }
  },
  tink(k = 1) {
    osc('sine', 2350 + Math.random() * 500, 0.16 * k, 0.16);
    osc('sine', 3900 + Math.random() * 600, 0.08 * k, 0.1);
  },
  twang(f = 110, k = 0.6) {
    pluck(f, k, 0.996);
  },
  pluck(f: number, k = 0.5, at = 0) {
    pluck(f, k, 0.9965, at);
  },
  thunk() {
    osc('sine', 150, 0.4, 0.14, { to: 62 });
    noise(0.06, 0.12, 'lowpass', 900);
  },
  whirr(d = 1) {
    osc('sawtooth', 60, 0.06, d, { to: 150, lp: 700 });
    for (let i = 0; i < d * 18; i++) noise(0.016, 0.06, 'bandpass', 1900, 3, i / 18);
  },
  swish() {
    noise(0.22, 0.12, 'bandpass', 1400, 0.7);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, 0.16, 0.3, { at: i * 0.075 }));
  },
  comet() {
    noise(1.3, 0.1, 'bandpass', 900, 0.6);
    osc('sine', 880, 0.05, 1.2, { to: 220 });
  },
};

/** one square-wave note, the 8-bit voice */
export function chip(f: number, len = 0.14) {
  osc('square', f, 0.11, len, { attack: 0.004 });
  osc('square', f * 2, 0.035, len * 0.7, { attack: 0.004 });
}
