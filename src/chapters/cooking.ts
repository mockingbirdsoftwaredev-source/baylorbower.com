// One long noodle. Twirl the fork and it serves up a recipe from Baylor's Online Cookbook.
// The recipes are the list in the page (#cooking .list), so every name and link is in the HTML.

import { Base } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, rng, smooth, through, join, TAU, type Pt } from '../engine/math';
import { MAT, Ribbon, type RibbonMat, type Stage } from '../engine/stage';
import { sound } from '../engine/audio';

export class Cooking extends Base {
  private dishes: HTMLElement[] = [];
  private fork: Pt = { x: 0, y: 0 }; // where the tines meet the bundle
  private fh = 460;
  private turns = 0;
  private ang = 0;
  private vel = 0;
  private held = false;
  private lastA = 0;
  private btn!: HTMLButtonElement;
  private out!: HTMLElement;
  private inR = new Ribbon();
  private left = new Ribbon();
  private right = new Ribbon();
  private outR = new Ribbon();
  private mid = new Ribbon();
  private coils: { r: Ribbon; back: Ribbon; y: number; k: number; tilt: number; j: number }[] = [];
  private c!: LayoutCtx;
  private xs = { l: 0, r: 0, y: 0 };
  private dirty = true;
  private rnd = rng(5);
  private maxTurns = 6;
  private acc = 0;
  private spun = 0; // radians since the last dish
  private n = -1;

  constructor() {
    super('cooking', '#56485e');
  }
  exit = (p: boolean) => (p ? 0.04 : 0.03);

  init(d: Director) {
    super.init(d);
    this.btn = this.toy.querySelector('.fork')!;
    this.out = this.toy.querySelector('.out')!;
    this.dishes = [...this.toy.querySelectorAll<HTMLElement>('.list > li > *')];
    this.serve(true);
    const ang = (e: PointerEvent) => Math.atan2(e.pageY - (this.fork.y - this.fh * 0.1), e.pageX - this.fork.x);
    this.btn.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.btn.setPointerCapture(e.pointerId);
      this.held = true;
      this.lastA = ang(e);
      this.acc = 0;
      d.wake(0.3);
    });
    this.btn.addEventListener('pointermove', (e) => {
      if (!this.held) return;
      const a = ang(e);
      let da = a - this.lastA;
      if (da > Math.PI) da -= TAU;
      if (da < -Math.PI) da += TAU;
      this.lastA = a;
      this.acc += Math.abs(da);
      this.vel = lerp(this.vel, clamp(Math.abs(da) * 80, 0, 26), 0.5);
      d.wake(0.6);
    });
    const up = () => {
      if (!this.held) return;
      this.held = false;
      // a plain tap still gives it a good spin
      if (this.acc < 0.6) this.vel = Math.max(this.vel, 14);
      d.wake(2);
    };
    this.btn.addEventListener('pointerup', up);
    this.btn.addEventListener('pointercancel', up);
    this.btn.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.vel = Math.min(26, this.vel + 14);
        d.wake(2);
      }
    });
  }

  private serve(first = false) {
    if (!this.dishes.length) return;
    this.n = (this.n + 1) % this.dishes.length;
    const el = document.createElement('div');
    el.append(this.dishes[this.n].cloneNode(true));
    if (first) this.out.append(el);
    else {
      this.swap(this.out, el);
      this.won();
    }
  }

  place(c: LayoutCtx) {
    this.c = c;
    const { T, phone } = this;
    this.fh = phone ? Math.min(320, T.h * 0.58) : clamp(T.h * 0.66, 340, 500);
    this.fork = { x: T.x + T.w * 0.5, y: T.y + T.h * (phone ? 0.55 : 0.6) };
    this.xs = { l: phone ? T.x + 4 : T.x + T.w * 0.06, r: phone ? T.x + T.w - 4 : T.x + T.w * 0.95, y: this.fork.y - (phone ? 46 : 64) };
    const w = phone ? 150 : 190;
    this.btn.style.width = w + 'px';
    this.btn.style.height = this.fh * 0.9 + 'px';
    this.btn.style.marginLeft = -w / 2 + 'px';
    this.btn.style.marginTop = -this.fh * 0.74 + 'px';
    this.at(this.btn, this.fork.x, this.fork.y);
    this.build();
    this.window(this.sec.y + 8, this.sec.y + this.sec.h);
    if (!this.coils.length) for (let j = 0; j < 22; j++) this.coils.push({ r: new Ribbon(), back: new Ribbon(), y: (this.rnd() - 0.5) * 2, k: 0.55 + this.rnd() * 0.5, tilt: (this.rnd() - 0.5) * 0.34, j });
    this.wrap();
  }

  /** bundle radius grows with turns */
  private get R() {
    return (this.phone ? 22 : 30) + Math.min(this.maxTurns, this.turns) * (this.phone ? 6 : 8);
  }
  private get shownCoils() {
    return Math.min(this.coils.length, Math.floor(this.turns * 3.4));
  }

  private build() {
    const { c, sec, phone } = this;
    const end = sec.y + sec.h;
    const slack = lerp(phone ? 88 : 150, 14, clamp(this.turns / this.maxTurns));
    const f = this.fork;
    const { l, r, y } = this.xs;
    const sway = Math.sin(this.ang) * Math.min(8, this.vel);
    const inXY = through([c.from, { x: c.from.x + (phone ? 4 : 16), y: lerp(sec.y, y, 0.4) }, { x: r + (phone ? -4 : 22), y: lerp(sec.y, y, 0.8) }, { x: r, y }], 6);
    const ra = through([{ x: r, y }, { x: lerp(r, f.x, 0.34), y: y + slack * 0.95 + 24 }, { x: lerp(r, f.x, 0.72), y: f.y + slack * 0.5 }, { x: f.x + this.R * 0.82, y: f.y + 6 + sway }], 5);
    const la = through([{ x: f.x - this.R * 0.82, y: f.y + 6 - sway }, { x: lerp(l, f.x, 0.72), y: f.y + slack * 0.5 }, { x: lerp(l, f.x, 0.34), y: y + slack * 0.95 + 24 }, { x: l, y }], 5);
    const outXY = through([{ x: l, y }, { x: l - (phone ? 2 : 26), y: lerp(y, end, 0.3) }, { x: lerp(l, c.to.x, 0.8), y: lerp(y, end, 0.7) }, c.to], 6);
    this.inR.set(inXY);
    this.right.set(ra);
    this.left.set(la);
    this.outR.set(outXY);
    // the bit that passes behind the tines
    const e1 = { x: f.x - this.R * 0.82, y: f.y + 6 - sway };
    const e2 = { x: f.x + this.R * 0.82, y: f.y + 6 + sway };
    this.mid.set(through([{ x: e1.x - 4, y: e1.y + 5 }, e1, { x: f.x, y: f.y - 8 }, e2, { x: e2.x + 4, y: e2.y + 5 }], 4));
    // the jack hops over the bundle
    const arc = through([{ x: f.x + this.R * 0.82, y: f.y + 6 + sway }, { x: f.x + this.R * 0.6, y: f.y - this.R * 0.7 }, { x: f.x, y: f.y - this.R * 1.05 }, { x: f.x - this.R * 0.6, y: f.y - this.R * 0.7 }, { x: f.x - this.R * 0.82, y: f.y + 6 - sway }], 5);
    this.line = new Poly(join(inXY, ra, arc, la, outXY));
    this.dirty = false;
  }

  private wrap() {
    const n = this.shownCoils;
    const R = this.R;
    for (let i = 0; i < n; i++) {
      const k = this.coils[i];
      const grow = smooth(0, 1, this.turns * 3.4 - i);
      const rr = R * (0.6 + 0.42 * k.k) * (0.7 + 0.3 * (i / 22));
      const yy = this.fork.y + k.y * R * 0.62 + 2;
      const squash = Math.sqrt(Math.max(0.12, 1 - Math.pow(k.y * 0.8, 2)));
      const seg = 22;
      const f = new Float32Array((seg + 1) * 2);
      const b = new Float32Array((seg + 1) * 2);
      const spin = Math.sin(this.ang + k.j * 1.7) * 0.1;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI;
        const cx = Math.cos(a) * rr * squash * grow;
        const sy = Math.sin(a) * rr * 0.34 * squash;
        const t = k.tilt + spin;
        f[s * 2] = this.fork.x + cx - sy * Math.sin(t);
        f[s * 2 + 1] = yy + sy + cx * Math.sin(t);
        b[s * 2] = this.fork.x + cx + sy * Math.sin(t);
        b[s * 2 + 1] = yy - sy + cx * Math.sin(t);
      }
      k.r.set(f, k.j * 40);
      k.back.set(b, k.j * 40);
    }
  }

  update(dt: number) {
    let busy = this.held;
    if (this.vel > 0.05) {
      const da = this.vel * dt;
      this.ang += da;
      this.spun += da;
      if (this.turns < this.maxTurns) this.turns += da / TAU;
      this.vel *= Math.exp(-(this.held ? 1.1 : 1.6) * dt);
      // one dish per twirl: either a full turn of the hand, or when a spin runs down
      if (this.spun > TAU * 2.2 || (!this.held && this.spun > TAU * 0.8 && this.vel < 2.2)) {
        this.spun = 0;
        sound.swish();
        this.serve();
      }
      this.dirty = true;
      busy = true;
    } else this.vel = 0;
    if (this.dirty) {
      this.build();
      this.wrap();
    }
    return busy;
  }

  draw(s: Stage) {
    const tw = this.cord;
    const nd: RibbonMat = { ...MAT.noodle, w: this.phone ? 4.2 : 5.4 };
    s.ribbon(this.inR, tw);
    s.ribbon(this.outR, tw);
    s.ribbon(this.right, nd);
    s.ribbon(this.left, nd);
    s.ribbon(this.mid, nd, { noShadow: true });
    s.dot(this.xs.l, this.xs.y, tw.w * 1.6, [0.9, 0.86, 0.71], 1);
    s.dot(this.xs.r, this.xs.y, tw.w * 1.6, [0.9, 0.86, 0.71], 1);
    s.flushDots(0.8);
    const n = this.shownCoils;
    const thin: RibbonMat = { ...nd, w: nd.w * 0.86, shadow: 0 };
    for (let i = 0; i < n; i++) s.ribbon(this.coils[i].back, thin, { noShadow: true });
    const f = this.fork;
    const w = Math.max(0.34, Math.abs(Math.cos(this.ang)));
    const t = s.tex('toys/fork.webp');
    const H = this.fh;
    const tipY = f.y + H * 0.12;
    s.sprite(t, f.x + 14, tipY + 20, H, { ay: 0.985, w: ((H * t.w) / t.h) * w, alpha: 0.2, tint: [0, 0, 0, 1] });
    s.sprite(t, f.x, tipY, H, { ay: 0.985, w: ((H * t.w) / t.h) * w });
    for (let i = 0; i < n; i++) s.ribbon(this.coils[i].r, thin, { noShadow: i % 3 !== 0, halo: 0.3 });
  }
}
