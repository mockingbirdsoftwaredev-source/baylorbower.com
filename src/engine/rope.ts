// Verlet rope in page pixels. Used wherever string has to hang, sag or get pulled.

import { clamp, type Pt } from './math';

export class Rope {
  n: number;
  xy: Float32Array;
  pr: Float32Array;
  pin: Uint8Array;
  seg: number;
  g = 1500;
  drag = 0.985;
  iters = 14;
  energy = 1;
  constructor(a: Pt, b: Pt, n: number, length: number) {
    this.n = n;
    this.seg = length / (n - 1);
    this.xy = new Float32Array(n * 2);
    this.pr = new Float32Array(n * 2);
    this.pin = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      this.xy[i * 2] = a.x + (b.x - a.x) * t;
      this.xy[i * 2 + 1] = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 10;
    }
    this.pr.set(this.xy);
    this.pin[0] = this.pin[n - 1] = 1;
  }
  setEnd(which: 0 | 1, p: Pt) {
    const i = which ? this.n - 1 : 0;
    this.xy[i * 2] = p.x;
    this.xy[i * 2 + 1] = p.y;
    this.pr[i * 2] = p.x;
    this.pr[i * 2 + 1] = p.y;
  }
  /** kick point i by a velocity (px/s) */
  kick(i: number, vx: number, vy: number) {
    this.pr[i * 2] -= vx / 60;
    this.pr[i * 2 + 1] -= vy / 60;
    this.energy = 1;
  }
  settle(steps = 240) {
    for (let i = 0; i < steps; i++) this.step(1 / 60);
    this.energy = 0;
  }
  step(dt: number) {
    const { n, xy, pr, pin, seg } = this;
    const h = clamp(dt, 0.004, 0.024);
    const g = this.g * h * h;
    let e = 0;
    for (let i = 0; i < n; i++) {
      if (pin[i]) continue;
      const a = i * 2;
      const vx = (xy[a] - pr[a]) * this.drag;
      const vy = (xy[a + 1] - pr[a + 1]) * this.drag;
      e = Math.max(e, Math.abs(vx) + Math.abs(vy));
      pr[a] = xy[a];
      pr[a + 1] = xy[a + 1];
      xy[a] += vx;
      xy[a + 1] += vy + g;
    }
    for (let k = 0; k < this.iters; k++) {
      for (let i = 0; i < n - 1; i++) {
        const a = i * 2;
        const b = a + 2;
        let dx = xy[b] - xy[a];
        let dy = xy[b + 1] - xy[a + 1];
        const d = Math.hypot(dx, dy) || 1e-6;
        const diff = (d - seg) / d;
        if (pin[i] && pin[i + 1]) continue;
        const wa = pin[i] ? 0 : pin[i + 1] ? 1 : 0.5;
        const wb = pin[i + 1] ? 0 : pin[i] ? 1 : 0.5;
        dx *= diff;
        dy *= diff;
        xy[a] += dx * wa;
        xy[a + 1] += dy * wa;
        xy[b] -= dx * wb;
        xy[b + 1] -= dy * wb;
      }
    }
    this.energy = e;
  }
  get moving() {
    return this.energy > 0.06;
  }
}
