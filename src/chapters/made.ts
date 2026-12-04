// A pull-string box. Pull the ring, let it wind back, and it hands over something Baylor built.
// What it hands over is the list in the page (#made .list), so every word and link is in the HTML.

import { Base, drag } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, smooth, through, join, type Pt } from '../engine/math';
import { MAT, Ribbon, type Stage } from '../engine/stage';
import { sound } from '../engine/audio';

export class Made extends Base {
  private items: HTMLElement[] = [];
  private box = { x: 0, y: 0, h: 300 };
  private eye: Pt = { x: 0, y: 0 };
  private hole: Pt = { x: 0, y: 0 };
  private rest: Pt = { x: 0, y: 0 };
  private ring: Pt = { x: 0, y: 0 };
  private held = false;
  private wind = 0; // seconds of winding left
  private windT = 1;
  private fromP: Pt = { x: 0, y: 0 };
  private shake = 0;
  private inR = new Ribbon();
  private outR = new Ribbon();
  private string = new Ribbon();
  private btn!: HTMLButtonElement;
  private out!: HTMLElement;
  private tIn = 0.5;
  private tOut = 0.6;
  private n = -1;
  private due = false;

  constructor() {
    super('made', '#7f5a5e');
  }
  exit = (p: boolean) => (p ? 0.04 : 0.03);

  init(d: Director) {
    super.init(d);
    this.btn = this.toy.querySelector('.pull')!;
    this.out = this.toy.querySelector('.out')!;
    this.items = [...this.toy.querySelectorAll<HTMLElement>('.list > li > *')];
    this.next(true);
    let off = { x: 0, y: 0 };
    drag(this.btn, {
      start: (p) => {
        this.held = true;
        this.wind = 0;
        off = { x: this.ring.x - p.x, y: this.ring.y - p.y };
      },
      move: (p) => {
        const L = this.phone ? 190 : 300;
        let x = p.x + off.x;
        let y = p.y + off.y;
        const dx = x - this.eye.x;
        const dy = y - this.eye.y;
        const m = Math.hypot(dx, dy);
        if (m > L) {
          x = this.eye.x + (dx / m) * L;
          y = this.eye.y + (dy / m) * L;
        }
        if (Math.floor(m / 16) !== Math.floor(Math.hypot(this.ring.x - this.eye.x, this.ring.y - this.eye.y) / 16)) sound.tink(0.12);
        this.ring = { x, y };
        d.wake(0.3);
      },
      end: () => {
        this.held = false;
        this.release();
      },
    });
    this.btn.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.ring = { x: this.rest.x + 30, y: this.rest.y + 130 };
        this.release();
      }
    });
  }

  private release() {
    const far = Math.hypot(this.ring.x - this.rest.x, this.ring.y - this.rest.y);
    this.fromP = { ...this.ring };
    // a plain tap still gives it a short pull
    if (far < 8) this.fromP = this.ring = { x: this.rest.x + 12, y: this.rest.y + 70 };
    this.windT = this.wind = this.d.calm ? 0.2 : clamp(far / 190, 0.5, 1.25);
    this.due = true;
    sound.whirr(this.windT);
    this.d.wake(this.windT + 0.6);
  }

  private next(first = false) {
    if (!this.items.length) return;
    this.n = (this.n + 1) % this.items.length;
    const el = this.items[this.n].cloneNode(true) as HTMLElement;
    if (first) this.out.append(el);
    else {
      this.swap(this.out, el);
      this.won();
    }
  }

  place(c: LayoutCtx) {
    const { T, sec, phone, vw } = this;
    const h = phone ? Math.min(220, T.h * 0.42) : Math.min(clamp(T.h * 0.5, 240, 370), T.w * 0.49);
    this.box = { x: T.x + T.w * 0.5, y: T.y + T.h * (phone ? 0.52 : 0.6), h };
    const b = this.box;
    // projected from the model (tools/toys/scenes.js, BOX)
    this.hole = { x: b.x + h * 0.254, y: b.y - h * 0.862 };
    this.eye = { x: b.x + h * 0.203, y: b.y - h * 0.387 };
    this.rest = { x: this.eye.x + 4, y: this.eye.y + h * 0.25 };
    if (!this.held && this.wind <= 0) this.ring = { ...this.rest };
    const top: Pt[] = phone
      ? [c.from, { x: c.from.x - 2, y: lerp(sec.y, T.y, 0.5) }, { x: c.from.x - 1, y: T.y - 46 }, { x: lerp(c.from.x, this.hole.x, 0.2), y: T.y + 14 }, { x: lerp(c.from.x, this.hole.x, 0.62), y: T.y + 22 }, { x: this.hole.x - 14, y: this.hole.y - 82 }, { x: this.hole.x, y: this.hole.y - 44 }, { x: this.hole.x, y: this.hole.y + h * 0.024 }]
      : [
          c.from,
          { x: c.from.x - 12, y: lerp(sec.y, this.hole.y, 0.28) },
          { x: lerp(c.from.x, this.hole.x, 0.18), y: lerp(sec.y, this.hole.y, 0.62) },
          { x: lerp(c.from.x, this.hole.x, 0.7), y: this.hole.y - 150 },
          { x: this.hole.x - 8, y: this.hole.y - 96 },
          { x: this.hole.x, y: this.hole.y + h * 0.024 },
        ];
    const a = through(top, 6);
    // out of the back left corner of the box and down to the next page
    const ex = { x: b.x - h * 0.62, y: b.y - h * 0.16 };
    const out = through([ex, { x: ex.x - (phone ? 34 : 70), y: ex.y + 34 }, { x: lerp(ex.x, c.to.x, 0.62), y: lerp(ex.y, sec.y + sec.h, 0.5) }, { x: c.to.x + (phone ? 2 : 10), y: lerp(ex.y, sec.y + sec.h, 0.82) }, c.to], 6);
    this.inR.set(a);
    this.outR.set(out);
    // inside the box: straight from the hole to the corner, out of sight
    this.line = new Poly(join(a, [this.hole.x, this.hole.y + h * 0.024, lerp(this.hole.x, ex.x, 0.5), b.y - h * 0.4, ex.x, ex.y], out));
    const La = new Poly(a).total;
    const Lo = new Poly(out).total;
    this.tIn = (La - 12) / this.line.total;
    this.tOut = (this.line.total - Lo + 26) / this.line.total;
    this.window(sec.y + 8, sec.y + sec.h);
    const w = Math.min(h * 1.5, vw - 84);
    this.out.style.left = `${b.x - T.x - h * (phone ? 0.62 : 0.66)}px`;
    this.out.style.top = `${b.y - T.y + (phone ? 34 : 46)}px`;
    this.out.style.width = `${w}px`;
  }

  pass(d: Director, t: number) {
    const inside = t > this.tIn && t < this.tOut && d.jack.mode === 'ride';
    if (inside !== !d.jack.shown) {
      d.jack.hide(inside);
      if (inside) {
        sound.thunk();
        this.shake = 1;
      }
    }
    if (inside) this.shake = Math.max(this.shake, clamp(d.jack.speed / 900));
  }
  leave(d: Director) {
    if (!d.jack.shown) d.jack.hide(false);
  }

  update(dt: number) {
    let busy = this.held;
    if (this.wind > 0) {
      this.wind = Math.max(0, this.wind - dt);
      const t = 1 - this.wind / this.windT;
      const e = t < 0.08 ? 0 : smooth(0.08, 1, t);
      this.ring = { x: lerp(this.fromP.x, this.rest.x, e), y: lerp(this.fromP.y, this.rest.y, e) };
      this.shake = Math.max(this.shake, 0.22 * (1 - t));
      busy = true;
      if (this.due && t > 0.45) {
        this.due = false;
        this.next();
      }
      if (this.wind === 0) sound.thunk();
    }
    this.shake *= Math.exp(-5 * dt);
    if (this.shake > 0.01) busy = true;
    this.at(this.btn, this.ring.x, this.ring.y);
    return busy;
  }

  draw(s: Stage, d: Director) {
    const b = this.box;
    const jx = this.shake > 0.01 && !d.calm ? Math.sin(d.now * 61) * 4 * this.shake : 0;
    const jr = this.shake > 0.01 && !d.calm ? Math.sin(d.now * 47) * 0.014 * this.shake : 0;
    s.ribbon(this.outR, this.cord);
    s.sprite(s.tex('toys/box.webp'), b.x + jx, b.y, b.h * 1.24, { ay: 0.9, rot: jr });
    s.ribbon(this.inR, this.cord);
    // the pull string, with a little sag when slack
    const e = this.eye;
    const r = this.ring;
    const len = Math.hypot(r.x - e.x, r.y - e.y);
    const sag = this.held || this.wind > 0 ? 0 : 5;
    const top = { x: r.x, y: r.y - 13 };
    this.string.set(through([{ x: e.x + jx, y: e.y }, { x: lerp(e.x, top.x, 0.5) + sag, y: lerp(e.y, top.y, 0.5) + sag }, top], 5));
    s.ribbon(this.string, { ...MAT.line, w: this.phone ? 2.2 : 2.7, pitch: 13, sx: 5, sy: 9 });
    const R = this.phone ? 38 : 48;
    s.dot(r.x + 7, r.y + R * 0.42, R * 0.5, [0, 0, 0], 0.16);
    s.flushDots(0);
    s.sprite(s.tex('toys/ring.webp'), r.x, r.y + R * 0.2, R, { rot: len > this.box.h * 0.3 ? Math.atan2(r.y - e.y, r.x - e.x) - Math.PI / 2 : 0 });
  }
}
