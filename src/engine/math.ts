// Small math kit shared by every chapter. No dependencies.

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const TAU = Math.PI * 2;
export const damp = (cur: number, target: number, rate: number, dt: number) => lerp(cur, target, 1 - Math.exp(-rate * dt));
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t: number) => {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const backOut = (t: number, k = 1.6) => {
  t = clamp(t) - 1;
  return 1 + (k + 1) * t * t * t + k * t * t;
};

/** Mulberry32. Same seed, same layout. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Pt = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export const inRect = (p: Pt, r: Rect, pad = 0) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export const hexLin = (h: string): [number, number, number] =>
  [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)) as [number, number, number];

/** Damped spring toward a moving target, exact for any dt. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public freq = 12,
    public zeta = 1,
  ) {}
  step(target: number, dt: number) {
    // semi implicit with substeps is plenty here and never explodes at these rates
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = this.freq * this.freq * (target - this.x) - 2 * this.zeta * this.freq * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  snap(x: number) {
    this.x = x;
    this.v = 0;
  }
}

// ---------- polylines ----------

/** A sampled line in page pixels. xy is [x0,y0,x1,y1,...], len is cumulative arc length. */
export class Poly {
  xy: Float32Array;
  len: Float32Array;
  n: number;
  total = 0;
  constructor(pts: ArrayLike<number>) {
    this.n = pts.length / 2;
    this.xy = pts instanceof Float32Array ? pts : new Float32Array(pts);
    this.len = new Float32Array(this.n);
    this.measure();
  }
  measure() {
    let s = 0;
    const { xy, len } = this;
    for (let i = 1; i < this.n; i++) {
      s += Math.hypot(xy[i * 2] - xy[i * 2 - 2], xy[i * 2 + 1] - xy[i * 2 - 1]);
      len[i] = s;
    }
    this.total = s;
    return this;
  }
  /** index i such that len[i] <= s < len[i+1] */
  find(s: number) {
    let lo = 0;
    let hi = this.n - 2;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (this.len[m] <= s) lo = m;
      else hi = m - 1;
    }
    return lo;
  }
  at(s: number, out: { x: number; y: number; tx: number; ty: number } = { x: 0, y: 0, tx: 1, ty: 0 }) {
    s = clamp(s, 0, this.total);
    const i = this.find(s);
    const a = this.len[i];
    const b = this.len[i + 1];
    const t = b > a ? (s - a) / (b - a) : 0;
    const x0 = this.xy[i * 2];
    const y0 = this.xy[i * 2 + 1];
    const x1 = this.xy[i * 2 + 2];
    const y1 = this.xy[i * 2 + 3];
    out.x = lerp(x0, x1, t);
    out.y = lerp(y0, y1, t);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    out.tx = (x1 - x0) / l;
    out.ty = (y1 - y0) / l;
    return out;
  }
  /** nearest arc length to a point */
  nearest(p: Pt) {
    let best = 1e9;
    let bs = 0;
    const { xy, len } = this;
    for (let i = 0; i < this.n - 1; i++) {
      const ax = xy[i * 2];
      const ay = xy[i * 2 + 1];
      const dx = xy[i * 2 + 2] - ax;
      const dy = xy[i * 2 + 3] - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = clamp(((p.x - ax) * dx + (p.y - ay) * dy) / l2);
      const d = Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t);
      if (d < best) {
        best = d;
        bs = lerp(len[i], len[i + 1], t);
      }
    }
    return { s: bs, d: best };
  }
  get first(): Pt {
    return { x: this.xy[0], y: this.xy[1] };
  }
  get last(): Pt {
    return { x: this.xy[this.n * 2 - 2], y: this.xy[this.n * 2 - 1] };
  }
}

/** Resample any polyline to an even step. */
export function resample(pts: ArrayLike<number>, step: number): Float32Array {
  const p = new Poly(pts);
  const n = Math.max(2, Math.round(p.total / step) + 1);
  const out = new Float32Array(n * 2);
  const o = { x: 0, y: 0, tx: 1, ty: 0 };
  for (let i = 0; i < n; i++) {
    p.at((i / (n - 1)) * p.total, o);
    out[i * 2] = o.x;
    out[i * 2 + 1] = o.y;
  }
  return out;
}

/** Laplacian fairing, ends pinned. Makes joins behave like a string with a little stiffness. */
export function fair(pts: Float32Array, iters: number, k = 0.5): Float32Array {
  const n = pts.length / 2;
  let a = new Float32Array(pts);
  let b = new Float32Array(pts);
  for (let it = 0; it < iters; it++) {
    for (let i = 1; i < n - 1; i++) {
      b[i * 2] = a[i * 2] + k * 0.5 * (a[i * 2 - 2] + a[i * 2 + 2] - 2 * a[i * 2]);
      b[i * 2 + 1] = a[i * 2 + 1] + k * 0.5 * (a[i * 2 - 1] + a[i * 2 + 3] - 2 * a[i * 2 + 1]);
    }
    [a, b] = [b, a];
  }
  return a;
}

/** Open up any bend tighter than minR so a thick string never folds over itself. */
export function relax(pts: Float32Array, minR: number, iters = 60): Float32Array {
  const n = pts.length / 2;
  const a = new Float32Array(pts);
  const mark = new Float32Array(n);
  // after the first full pass only look near places that were tight last time
  let hot: number[] = [];
  for (let i = 1; i < n - 1; i++) hot.push(i);
  for (let it = 0; it < iters && hot.length; it++) {
    const touched: number[] = [];
    let last = -1;
    for (const i of hot) {
      const ax = a[i * 2] - a[i * 2 - 2];
      const ay = a[i * 2 + 1] - a[i * 2 - 1];
      const bx = a[i * 2 + 2] - a[i * 2];
      const by = a[i * 2 + 3] - a[i * 2 + 1];
      const cr = ax * by - ay * bx;
      const dt = ax * bx + ay * by;
      const len = Math.sqrt(ax * ax + ay * ay) + Math.sqrt(bx * bx + by * by) || 1e-6;
      if ((2 * Math.abs(Math.atan2(cr, dt)) * minR) / len > 1) {
        for (let j = -5; j <= 5; j++) {
          const q = i + j;
          if (q < 1 || q > n - 2) continue;
          if (q > last) {
            touched.push(q);
            last = q;
            mark[q] = 0;
          }
          if (j > -5 && j < 5) mark[q] = Math.max(mark[q], 1 - Math.abs(j) / 5);
        }
      }
    }
    for (let pass = 0; pass < 2; pass++)
      for (const i of touched) {
        const w = mark[i] * 0.25;
        if (!w) continue;
        a[i * 2] += w * (a[i * 2 - 2] + a[i * 2 + 2] - 2 * a[i * 2]);
        a[i * 2 + 1] += w * (a[i * 2 - 1] + a[i * 2 + 3] - 2 * a[i * 2 + 1]);
      }
    hot = touched;
  }
  return a;
}

/** Where a line crosses itself: pairs of arc lengths [under, over]. */
export function crossings(p: Poly): [number, number][] {
  const out: [number, number][] = [];
  const { xy, len, n } = p;
  const cell = 24;
  const grid = new Map<number, number[]>();
  const key = (x: number, y: number) => Math.floor(x / cell) * 73856093 + Math.floor(y / cell) * 19349663;
  for (let i = 0; i < n - 1; i++) {
    const x1 = xy[i * 2];
    const y1 = xy[i * 2 + 1];
    const x2 = xy[i * 2 + 2];
    const y2 = xy[i * 2 + 3];
    const seen = new Set<number>();
    for (const [px, py] of [
      [x1, y1],
      [x2, y2],
    ])
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const c = grid.get(key(px + dx * cell, py + dy * cell));
          if (!c) continue;
          for (const j of c) {
            if (seen.has(j) || j > i - 3) continue;
            seen.add(j);
            const x3 = xy[j * 2];
            const y3 = xy[j * 2 + 1];
            const x4 = xy[j * 2 + 2];
            const y4 = xy[j * 2 + 3];
            const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
            if (Math.abs(d) < 1e-9) continue;
            const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
            const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
            if (t >= 0 && t < 1 && u >= 0 && u < 1) out.push([lerp(len[j], len[j + 1], u), lerp(len[i], len[i + 1], t)]);
          }
        }
    const k = key(x1, y1);
    const g = grid.get(k);
    if (g) g.push(i);
    else grid.set(k, [i]);
  }
  return out;
}

/** Smooth curve through way points (centripetal Catmull-Rom), evenly resampled. */
export function through(way: Pt[], step = 7): Float32Array {
  const out: number[] = [];
  const P = (i: number) => way[clamp(i, 0, way.length - 1)];
  for (let i = 0; i < way.length - 1; i++) {
    const p0 = i === 0 ? { x: 2 * P(0).x - P(1).x, y: 2 * P(0).y - P(1).y } : P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = i + 2 >= way.length ? { x: 2 * P(i + 1).x - P(i).x, y: 2 * P(i + 1).y - P(i).y } : P(i + 2);
    const t01 = Math.pow(Math.max(1e-3, dist(p0, p1)), 0.5);
    const t12 = Math.pow(Math.max(1e-3, dist(p1, p2)), 0.5);
    const t23 = Math.pow(Math.max(1e-3, dist(p2, p3)), 0.5);
    const m1x = p2.x - p1.x + t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12));
    const m1y = p2.y - p1.y + t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12));
    const m2x = p2.x - p1.x + t12 * ((p3.x - p2.x) / t23 - (p3.x - p1.x) / (t12 + t23));
    const m2y = p2.y - p1.y + t12 * ((p3.y - p2.y) / t23 - (p3.y - p1.y) / (t12 + t23));
    const n = Math.max(8, Math.ceil(dist(p1, p2) / step));
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push(
        (2 * t3 - 3 * t2 + 1) * p1.x + (t3 - 2 * t2 + t) * m1x + (-2 * t3 + 3 * t2) * p2.x + (t3 - t2) * m2x,
        (2 * t3 - 3 * t2 + 1) * p1.y + (t3 - 2 * t2 + t) * m1y + (-2 * t3 + 3 * t2) * p2.y + (t3 - t2) * m2y,
      );
    }
  }
  return resample(out, step);
}

export function join(...parts: ArrayLike<number>[]): Float32Array {
  const out: number[] = [];
  for (const p of parts) {
    let from = 0;
    if (out.length && Math.hypot(out[out.length - 2] - p[0], out[out.length - 1] - p[1]) < 0.5) from = 2;
    for (let i = from; i < p.length; i++) out.push(p[i]);
  }
  return new Float32Array(out);
}

// ---------- rotation ----------

export type Quat = [number, number, number, number]; // x y z w
export const qMul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qAxis = (x: number, y: number, z: number, a: number): Quat => {
  const l = Math.hypot(x, y, z) || 1;
  const s = Math.sin(a / 2) / l;
  return [x * s, y * s, z * s, Math.cos(a / 2)];
};
export const qNorm = (q: Quat): Quat => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
export const qSlerp = (a: Quat, b: Quat, t: number): Quat => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d = Math.abs(d);
  if (d > 0.9995) return qNorm([lerp(a[0], b[0] * s, t), lerp(a[1], b[1] * s, t), lerp(a[2], b[2] * s, t), lerp(a[3], b[3] * s, t)]);
  const th = Math.acos(d);
  const sa = Math.sin((1 - t) * th) / Math.sin(th);
  const sb = (Math.sin(t * th) / Math.sin(th)) * s;
  return [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb, a[2] * sa + b[2] * sb, a[3] * sa + b[3] * sb];
};
/** 3x3 column-major matrix that takes world vectors to object space (transpose of the rotation). */
export function qInvMat3(q: Quat, out = new Float32Array(9)) {
  const [x, y, z, w] = q;
  // rows of R become columns of R^T
  out[0] = 1 - 2 * (y * y + z * z);
  out[1] = 2 * (x * y - z * w);
  out[2] = 2 * (x * z + y * w);
  out[3] = 2 * (x * y + z * w);
  out[4] = 1 - 2 * (x * x + z * z);
  out[5] = 2 * (y * z - x * w);
  out[6] = 2 * (x * z - y * w);
  out[7] = 2 * (y * z + x * w);
  out[8] = 1 - 2 * (x * x + y * y);
  return out;
}
/** Orientation that makes a jack read as an asterisk: its (1,1,1) diagonal faces the viewer. */
export function qAsterisk(spin = 0): Quat {
  // rotate (1,1,1)/sqrt3 onto +z
  const s = 1 / Math.sqrt(3);
  const ax = s; // cross((s,s,s),(0,0,1)) = (s, -s, 0)
  const q = qAxis(ax, -ax, 0, Math.acos(s));
  return qNorm(qMul(qAxis(0, 0, 1, spin), q));
}
