// The name, in one piece of cord. Pull the ring and it becomes a straight line; let go and it goes back.

import type { Chapter, Director, LayoutCtx } from '../engine/director';
import { clamp, crossings, easeInOut, lerp, Poly, smooth, Spring, through, type Pt } from '../engine/math';
import { cord, MAT, Ribbon, type RibbonMat, type Stage } from '../engine/stage';
import { strung, word, wordWidth } from '../engine/script';
import { sound } from '../engine/audio';

const GAP = 96;

export class Hero implements Chapter {
  id = 'top';
  paper = '#cf9579';
  line = new Poly([0, 0, 1, 1]);
  a = 0;
  b = 1;
  el: HTMLElement;
  private name = new Ribbon();
  private tail = new Ribbon();
  private mat: RibbonMat = { ...MAT.cord };
  private A = new Float32Array(0) as Float32Array; // lettered shape
  private L = new Float32Array(0) as Float32Array; // arc length
  private P = new Float32Array(0) as Float32Array; // live shape
  private cross: [number, number][] = [];
  private total = 0;
  private straightY = 0;
  private left: Pt = { x: 0, y: 0 };
  private rest: Pt = { x: 0, y: 0 }; // ring at rest
  private ring: Pt = { x: 0, y: 0 };
  private hand: Pt = { x: 0, y: 0 }; // where the pointer wants the ring
  private box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private pull = 0; // 0 lettered .. 1 straight
  private spring = new Spring(0, 15, 0.36);
  private held = false;
  private tug = false; // one small pull on its own, so the ring reads as something to hold
  private btn: HTMLButtonElement;
  private draw_ = 0; // write-on progress
  private wob = 0;
  private ends: HTMLElement;
  private endW = [0, 0];
  private auto = 0;
  private pulled = false;
  private phone = false;
  seat = { x: 0, y: 0, r: 40 };

  constructor() {
    this.el = document.getElementById('top')!;
    this.btn = this.el.querySelector('.ring')!;
    this.ends = this.el.querySelector('.ends')!;
  }
  exit = (phone: boolean) => (phone ? 0.955 : 0.972);

  init(d: Director) {
    const b = this.btn;
    let off = { x: 0, y: 0 };
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      b.setPointerCapture(e.pointerId);
      this.held = true;
      this.tug = false;
      this.pulled = true;
      off = { x: this.ring.x - e.pageX, y: this.ring.y - e.pageY };
      this.hand = { ...this.ring };
      b.classList.add('held');
      sound.twang(82, 0.4);
      d.wake(0.3);
    });
    b.addEventListener('pointermove', (e) => {
      if (!this.held) return;
      this.reach(e.pageX + off.x, e.pageY + off.y);
      d.wake(0.2);
    });
    const up = () => {
      if (!this.held) return;
      this.held = false;
      b.classList.remove('held');
      sound.twang(55, 0.8);
      d.wake(1);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.pulled = true;
        this.auto = 2.4; // keyboard: pull, hold, let go
        d.wake(3);
      }
    });
    if (d.calm) this.draw_ = 1;
  }

  layout(c: LayoutCtx) {
    const { vw, phone, sec } = c;
    this.phone = phone;
    const area = c.rect('.name');
    const pts: number[] = [];
    let k: number;
    let end: Pt;
    const push = (arr: ArrayLike<number>, from = 0) => {
      for (let i = from; i < arr.length; i++) pts.push(arr[i]);
    };
    const lastP = () => ({ x: pts[pts.length - 2], y: pts[pts.length - 1] });
    if (!phone) {
      k = Math.min((area.w * 0.84) / (wordWidth('Baylor') + wordWidth('Bower') + GAP), area.h / 420);
      const w = (wordWidth('Baylor') + wordWidth('Bower') + GAP) * k;
      const x = area.x + (area.w - w) * 0.46;
      const y = area.y + 276 * k + Math.max(0, area.h - 420 * k) * 0.55;
      push(word('Baylor', x, y, k));
      const bx = x + (wordWidth('Baylor') + GAP) * k;
      const B = word('Bower', bx, y, k);
      const e = lastP();
      push(through([{ x: e.x - 4 * k, y: e.y + 6 * k }, e, { x: e.x + 24 * k, y: e.y - 62 * k }, { x: bx - 16 * k, y: B[1] + 78 * k }, { x: B[0], y: B[1] }], 5), 4);
      push(B, 2);
      const f = lastP();
      end = { x: Math.min(f.x + 74 * k, vw - 64), y: f.y - 34 * k };
      push(through([{ x: f.x - 4 * k, y: f.y + 6 * k }, f, { x: f.x + 28 * k, y: f.y - 52 * k }, end], 5), 4);
      this.straightY = y - 60 * k;
    } else {
      k = Math.min((area.w - 34) / (wordWidth('Baylor') + 24), area.h / 800);
      const x = area.x + 22 + (area.w - 34 - (wordWidth('Baylor') + 24) * k) / 2;
      const y1 = area.y + 280 * k + Math.max(0, area.h - 800 * k) * 0.4;
      const y2 = y1 + 404 * k;
      push(word('Baylor', x, y1, k));
      const bx = x + 18 * k;
      const B = word('Bower', bx, y2, k);
      const e = lastP();
      // underline swash back to the second B
      push(
        through(
          [
            { x: e.x - 4 * k, y: e.y + 6 * k },
            e,
            { x: e.x + 16 * k, y: e.y + 60 * k },
            { x: e.x - 90 * k, y: y1 + 118 * k },
            { x: x + 480 * k, y: y1 + 96 * k },
            { x: x + 210 * k, y: y1 + 84 * k },
            { x: x + 40 * k, y: y1 + 120 * k },
            { x: bx - 46 * k, y: y2 - 150 * k },
            { x: bx - 24 * k, y: y2 - 84 * k },
            { x: B[0], y: B[1] },
          ],
          5,
        ),
        4,
      );
      push(B, 2);
      const f = lastP();
      end = { x: Math.min(f.x + 66 * k, vw - 46), y: f.y - 30 * k };
      push(through([{ x: f.x - 4 * k, y: f.y + 6 * k }, f, { x: f.x + 26 * k, y: f.y - 48 * k }, end], 5), 4);
      this.straightY = (y1 + y2) / 2 - 30 * k;
    }
    this.mat = cord(vw);
    const W = this.mat.w;
    // the lettering only changes with width, so shifts in page height reuse it
    const key = [vw, k.toFixed(4), pts[0].toFixed(1), end.x.toFixed(1), phone].join();
    const baseY = pts[1];
    let xy: Float32Array;
    if (this.memo?.key === key) {
      xy = new Float32Array(this.memo.xy);
      const dy = baseY - this.memo.xy[1];
      for (let i = 1; i < xy.length; i += 2) xy[i] += dy;
    } else {
      xy = strung(pts, Math.max(2.4, 4 * k), k, W * 2.1);
      this.memo = { key, xy: new Float32Array(xy), cross: crossings(new Poly(xy)) };
    }
    this.A = xy;
    this.P = new Float32Array(xy);
    const poly = new Poly(xy);
    this.L = poly.len;
    this.total = poly.total;
    this.cross = this.memo.cross;
    this.left = poly.first;
    this.rest = poly.last;
    if (!this.held) this.ring = { ...this.rest };
    this.box = { x0: lerp(this.left.x, this.rest.x, 0.62), y0: area.y + area.h * 0.06, x1: vw - (phone ? 26 : 44), y1: area.y + area.h - (phone ? 30 : 4) };
    this.name.set(this.P);
    this.endW = [...this.ends.children].map((e) => (e as HTMLElement).offsetWidth);
    this.endsAt(sec.y);

    // tail: from the first letter down the left side, under the words, out at the bottom right
    const seat = c.rect('.seat');
    const sr = Math.max(17, seat.h * 0.68);
    this.seat = { x: seat.x + Math.max(seat.w * 0.55, sr + 7), y: seat.y + seat.h * 0.18, r: sr };
    const copy = c.rect('.copy');
    const floor = Math.min(sec.y + sec.h - (phone ? 70 : 84), copy.y + copy.h + (phone ? 64 : 70));
    const L0 = this.left;
    const lx = phone ? 10 : Math.max(22, L0.x * 0.36);
    const way: Pt[] = [
      { x: L0.x, y: L0.y },
      { x: L0.x - 5 * k, y: L0.y + 46 * k },
      { x: lx, y: lerp(L0.y, floor, 0.45) },
      { x: lx + (phone ? 6 : 16), y: floor - (phone ? 60 : 70) },
      { x: lx + (phone ? 60 : 120), y: floor - 4 },
      { x: vw * 0.4, y: floor + (phone ? 8 : 18) },
      { x: vw * 0.68, y: floor - (phone ? 4 : 6) },
      { x: c.to.x - (phone ? 30 : 60), y: floor + (phone ? 14 : 22) },
      { x: c.to.x, y: sec.y + sec.h },
    ];
    const tailXY = through(way, 6);
    this.tail.set(tailXY);
    const full = new Poly(tailXY);
    // the jack lands under its seat and rolls on from there
    const sx = seat.x + seat.w / 2;
    let s0 = 0;
    for (let i = 0; i < full.n; i++) if (full.xy[i * 2] < sx || full.len[i] < full.total * 0.35) s0 = full.len[i];
    const cut: number[] = [];
    for (let i = 0; i < full.n; i++) if (full.len[i] >= s0) cut.push(full.xy[i * 2], full.xy[i * 2 + 1]);
    this.line = new Poly(cut.length >= 4 ? cut : tailXY);
    this.a = sec.y + c.vh * 0.56 + 6;
    this.b = Math.max(this.a + c.vh * 0.4, sec.y + sec.h + c.vh * 0.02);
  }

  private reach(x: number, y: number) {
    this.hand = { x, y };
    this.ring = { x: clamp(x, this.box.x0, this.box.x1), y: clamp(y, this.box.y0, this.box.y1) };
  }

  /** the words at each end lie along the line, however it is pulled */
  private endsAt(secY: number) {
    const { left, ring, straightY: sy } = this;
    const ex = Math.max(ring.x, left.x + 120);
    const a = Math.atan2(ring.y - sy, ex - left.x);
    const len = Math.hypot(ex - left.x, ring.y - sy);
    const [l1, l2] = this.ends.children as unknown as HTMLElement[];
    const gap = this.phone ? 14 : 18;
    const put = (el: HTMLElement, along: number) => {
      const x = left.x + Math.cos(a) * along - Math.sin(a) * gap;
      const y = sy + Math.sin(a) * along + Math.cos(a) * gap;
      el.style.transformOrigin = '0 0';
      el.style.transform = `translate3d(${x.toFixed(1)}px,${(y - secY).toFixed(1)}px,0) rotate(${a.toFixed(4)}rad)`;
    };
    put(l1, this.phone ? 2 : 6);
    put(l2, Math.max(this.endW[0] + 26, len - this.endW[1] - (this.phone ? 30 : 44)));
  }

  update(dt: number, d: Director) {
    let busy = false;
    if (this.draw_ < 1) {
      this.draw_ = Math.min(1, this.draw_ + dt / 2.6);
      busy = true;
      if (this.draw_ >= 1)
        d.after(1500, () => {
          if (this.pulled || scrollY > 120) return;
          this.tug = true;
          this.spring.v = 2.1;
        });
    }
    if (this.auto > 0) {
      this.auto -= dt;
      const t = smooth(2.4, 1.7, this.auto);
      const back = this.auto < 0.4;
      if (back) this.ring = { ...this.rest };
      else this.reach(this.rest.x - 40 * t, this.rest.y + 240 * t);
      this.held = !back;
      if (back && this.auto + dt >= 0.4) {
        this.held = false;
        sound.twang(55, 0.8);
      }
      busy = true;
    }
    if (this.held) {
      const far = Math.hypot(this.hand.x - this.rest.x, this.hand.y - this.rest.y);
      const want = clamp(far / (d.phone ? 130 : 210));
      const was = this.pull;
      this.pull += (want - this.pull) * (1 - Math.exp(-14 * dt));
      if (was < 0.96 && this.pull >= 0.96) {
        sound.twang(165, 0.7);
        this.wob = 1;
        d.done.add('top');
      }
      this.spring.x = this.pull;
      this.spring.v = 0;
      busy = true;
    } else if (Math.abs(this.spring.x) > 0.0008 || Math.abs(this.spring.v) > 0.004) {
      this.pull = this.spring.step(0, dt);
      if (this.tug) {
        this.ring = { x: this.rest.x - 60 * this.pull, y: this.rest.y + 190 * this.pull };
      } else {
        const g = 1 - Math.exp(-13 * dt);
        this.ring.x += (this.rest.x - this.ring.x) * g;
        this.ring.y += (this.rest.y - this.ring.y) * g;
      }
      busy = true;
    } else if (this.pull !== 0) {
      this.pull = 0;
      this.tug = false;
      this.spring.snap(0);
      this.ring = { ...this.rest };
      busy = true;
    }
    this.wob *= Math.exp(-3.2 * dt);
    if (this.wob > 0.01) busy = true;
    if (this.pull || this.held || this.wasPulled) this.shape(d);
    this.wasPulled = !!this.pull || this.held;
    const show = smooth(0.6, 0.97, this.pull);
    this.ends.style.opacity = show.toFixed(3);
    if (show > 0) this.endsAt(this.el.offsetTop + d.oy);
    this.btn.style.transform = `translate3d(${this.ring.x - d.ox}px,${this.ring.y - this.el.offsetTop - d.oy}px,0)`;
    return busy;
  }

  private shape(d: Director) {
    const { A, L, P, total, left } = this;
    const n = L.length;
    const u = this.pull;
    const ring = this.ring;
    // straight line runs from the pin to the ring; the slack goes past the ring, out of sight to the right
    const ex = Math.max(ring.x, left.x + 120);
    const ey = ring.y;
    const sy = this.straightY;
    const span = Math.hypot(ex - left.x, ey - sy);
    for (let i = 0; i < n; i++) {
      const s = L[i] / total;
      // the pulled (right) end straightens first
      const e = u <= 0 ? u * 0.6 * Math.sin(s * 9) * 0.35 : easeInOut(clamp(u * 1.55 - (1 - s) * 0.55));
      const f = L[i] / span;
      const bx = f <= 1 ? lerp(left.x, ex, f) : ex + Math.sin(L[i] * 0.3) * 5;
      let by = f <= 1 ? lerp(sy, ey, f) : ey + Math.cos(L[i] * 0.3) * 4;
      if (f <= 1) by += Math.sin(f * Math.PI * 7 + d.now * 60) * 5 * this.wob * Math.sin(f * Math.PI);
      const jig = u > 0 && u < 1 ? Math.sin(i * 0.35 + d.now * 40) * 1.2 * u * (1 - e) : 0;
      P[i * 2] = lerp(A[i * 2], bx, e);
      P[i * 2 + 1] = lerp(A[i * 2 + 1], by, e) + jig;
    }
    // the last stretch always reaches the ring
    const m = Math.min(26, n - 1);
    if (u < 0.5) {
      const px = P[(n - 1) * 2];
      const py = P[(n - 1) * 2 + 1];
      for (let j = 0; j <= m; j++) {
        const i = n - 1 - m + j;
        const w = (j / m) * (j / m);
        P[i * 2] += (ring.x - px) * w;
        P[i * 2 + 1] += (ring.y - py) * w;
      }
    }
    this.name.set(P);
    // hide what has already been reeled in
    const gone = u > 0.645 ? total * (1 - (1.55 * u - 1) / 0.55) : total;
    this.cut = u > 0.02 ? Math.max(span + 2, gone) : 1e7;
  }
  private cut = 1e7;
  private wasPulled = false;
  private memo: { key: string; xy: Float32Array; cross: [number, number][] } | null = null;

  draw(s: Stage, d: Director) {
    const M = this.mat;
    // the cord comes up from the page below, reaches the pin, then writes
    const p1 = easeInOut(clamp(this.draw_ / 0.3));
    const to = this.draw_ < 1 ? easeInOut(clamp((this.draw_ - 0.2) / 0.8)) * this.total : this.cut;
    s.ribbon(this.tail, M, p1 < 1 ? { from: this.tail.total * (1 - p1) } : {});
    s.ribbon(this.name, M, { to });
    if (Math.abs(this.pull) < 0.05) {
      const h = M.w;
      for (const [, over] of this.cross) if (over + h * 4.4 < to) s.ribbon(this.name, M, { from: over - h * 4.4, to: over + h * 4.4, fade: h * 2.6, halo: 0.36 });
    }
    // the steel pin that holds the left end
    const r = Math.max(5.5, M.w * 1.25) * smooth(0.12, 0.26, this.draw_);
    s.dot(this.left.x + 3, this.left.y + 6, r * 1.9, [0, 0, 0], 0.3);
    s.flushDots(0);
    s.dot(this.left.x, this.left.y, r, [0.42, 0.43, 0.46], 1);
    s.dot(this.left.x - r * 0.16, this.left.y - r * 0.18, r * 0.74, [0.82, 0.83, 0.85], 1);
    s.flushDots(0.72);
    const st = smooth(0.6, 0.97, this.pull);
    if (st > 0.01) {
      const ch = d.phone ? 66 : 100;
      const ex = Math.max(this.ring.x, this.left.x + 120);
      const cx = this.left.x + ch * 0.5;
      const cy = this.straightY + ((this.ring.y - this.straightY) * (cx - this.left.x)) / (ex - this.left.x);
      s.sprite(s.tex('toys/cow-hereford.webp'), cx, cy + 8, ch * 1.2 * st, { ay: 0.9, ax: 0.46, alpha: st, rot: Math.atan2(this.ring.y - this.straightY, ex - this.left.x) });
    }
    if (this.draw_ >= 1) {
      const R = d.phone ? 42 : 54;
      const a = Math.atan2(this.ring.y - this.rest.y, this.ring.x - this.rest.x);
      const rot = this.pull > 0.16 ? a * 0.3 : 0;
      s.dot(this.ring.x + 9, this.ring.y + R * 0.45 + 13, R * 0.55, [0, 0, 0], 0.16);
      s.flushDots(0);
      s.sprite(s.tex('toys/ring.webp'), this.ring.x, this.ring.y + R * 0.36, R, { rot });
    }
  }
}
