// Ups and downs: five beads on a steel wire. Drag them and the line bends; the jack rides whatever you draw.

import { Base, drag } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, Spring, through, join } from '../engine/math';
import { Ribbon, type RibbonMat, type Stage } from '../engine/stage';
import { sound } from '../engine/audio';

/** name, what, years, bead, resting height 0..1, read from the career list in the page (#startups .list), so the words are in the HTML */
const STOPS: [string, string, string, string, number][] = [...document.querySelectorAll<HTMLElement>('#startups .list > li')].map((li) => {
  const [what = '', years = ''] = [...li.querySelectorAll('span')].map((s) => (s.textContent || '').trim());
  return [(li.querySelector('b')?.textContent || '').trim(), what, years, li.dataset.bead || 'bead-yellow', Number(li.dataset.h ?? 0.5)];
});

export class Startups extends Base {
  private h: number[] = STOPS.map((s) => s[4]);
  private sp = STOPS.map((s) => new Spring(s[4], 16, 0.62));
  private btns: HTMLButtonElement[] = [];
  private tags: HTMLElement[] = [];
  private xs: number[] = [];
  private y0 = 0;
  private y1 = 0;
  private rib = new Ribbon();
  private tail = new Ribbon();
  private head = new Ribbon();
  private sticks: Ribbon[] = STOPS.map(() => new Ribbon());
  private held = -1;
  private c!: LayoutCtx;
  private r = 17;
  private dirty = true;
  private floor = 0;
  private under = false; // labels below the posts instead of above the beads
  private stagger = false; // and in two rows when the posts are close together

  constructor() {
    super('startups', '#6a505f');
  }
  exit = (p: boolean) => (p ? 0.94 : 0.93);

  init(d: Director) {
    super.init(d);
    STOPS.forEach(([name, what, years], i) => {
      const b = this.handle(`${name}. ${what}, ${years}`, 'grab bead');
      b.setAttribute('role', 'slider');
      b.setAttribute('aria-orientation', 'vertical');
      b.setAttribute('aria-valuemin', '0');
      b.setAttribute('aria-valuemax', '100');
      let off = 0;
      drag(b, {
        start: (p) => {
          this.held = i;
          off = this.by(i) - p.y;
          sound.tink(0.4);
        },
        move: (p) => {
          this.h[i] = clamp((this.y1 - (p.y + off)) / (this.y1 - this.y0), 0, 1);
          this.after(i);
        },
        end: () => {
          this.held = -1;
          sound.thunk();
          this.d.wake(1);
        },
      });
      b.addEventListener('keydown', (e) => {
        const k = { ArrowUp: 0.08, ArrowDown: -0.08, PageUp: 0.24, PageDown: -0.24, Home: -1, End: 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        this.h[i] = clamp(this.h[i] + k);
        this.after(i);
      });
      this.btns.push(b);
      const t = document.createElement('span');
      t.className = 'bead-tag';
      t.setAttribute('aria-hidden', 'true');
      t.append(name);
      for (const [cls, txt] of [['what', what], ['yrs', years]]) {
        const s = document.createElement('small');
        s.className = cls;
        s.textContent = txt;
        // the space keeps the words apart for anything that reads the text (each part is its own line anyway)
        t.append(' ', s);
      }
      this.toy.append(' ', t);
      this.tags.push(t);
      b.setAttribute('aria-valuenow', String(Math.round(this.h[i] * 100)));
    });
  }

  private after(i: number) {
    this.btns[i].setAttribute('aria-valuenow', String(Math.round(this.h[i] * 100)));
    this.won();
    this.d.wake(0.8);
  }

  private by(i: number) {
    return lerp(this.y1, this.y0, this.sp[i].x);
  }

  place(c: LayoutCtx) {
    this.c = c;
    const { T, phone } = this;
    this.under = T.w < 920;
    this.r = phone ? 15 : 19;
    const pad = phone ? 34 : T.w * 0.065;
    this.xs = STOPS.map((_, i) => T.x + pad + ((T.w - pad * 2) * i) / (STOPS.length - 1));
    this.stagger = this.under && (T.w - pad * 2) / (STOPS.length - 1) < 150;
    this.y0 = T.y + T.h * (phone ? 0.1 : this.under ? 0.12 : 0.2);
    this.y1 = T.y + T.h * (phone ? 0.64 : this.under ? 0.66 : 0.74);
    this.floor = T.y + T.h * (phone ? 0.78 : this.under ? 0.8 : 0.88);
    this.build();
    this.window(this.sec.y + 8, this.sec.y + this.sec.h);
  }

  private build() {
    const { c, sec, phone, T } = this;
    const P = this.xs.map((x, i) => ({ x, y: this.by(i) }));
    const first = P[0];
    const last = P[P.length - 1];
    const startX = phone ? c.from.x - 2 : Math.min(c.from.x, T.x - 10);
    const headXY = through([c.from, { x: c.from.x - (phone ? 6 : 18), y: lerp(sec.y, first.y, 0.4) }, { x: startX + (phone ? -4 : 4), y: lerp(sec.y, first.y, 0.78) }, { x: (startX + first.x) / 2 - 6, y: first.y - 6 }], 6);
    const hx = headXY[headXY.length - 2];
    const hy = headXY[headXY.length - 1];
    const mid = through([{ x: hx, y: hy }, ...P, { x: last.x + (phone ? 14 : 40), y: last.y + 10 }], 6);
    const mx = mid[mid.length - 2];
    const my = mid[mid.length - 1];
    const endY = sec.y + sec.h;
    const tailXY = through([{ x: mx, y: my }, { x: c.to.x + (phone ? 4 : 22), y: lerp(my, endY, 0.28) }, { x: c.to.x - (phone ? 2 : 14), y: lerp(my, endY, 0.7) }, c.to], 6);
    this.head.set(headXY);
    this.rib.set(mid);
    this.tail.set(tailXY);
    this.sticks.forEach((r, i) => r.set([this.xs[i], P[i].y + 4, this.xs[i], (P[i].y + this.floor) / 2, this.xs[i], this.floor]));
    this.line = new Poly(join(headXY, mid, tailXY));
    this.dirty = false;
  }

  update(dt: number, d: Director) {
    let busy = this.held >= 0;
    this.sp.forEach((s, i) => {
      const was = s.x;
      if (d.calm) s.snap(this.h[i]);
      else if (Math.abs(s.x - this.h[i]) > 0.0004 || Math.abs(s.v) > 0.004) s.step(this.h[i], dt);
      else s.snap(this.h[i]);
      if (Math.abs(s.x - was) > 1e-5) {
        busy = true;
        this.dirty = true;
      }
    });
    if (this.dirty) this.build();
    this.btns.forEach((b, i) => this.at(b, this.xs[i], this.by(i)));
    this.tags.forEach((t, i) => {
      const half = (t.offsetWidth || 90) / 2 + 8;
      // wide: each label rides above its bead. narrow: they sit under the posts, in two rows
      if (this.under) this.at(t, clamp(this.xs[i], half, this.vw - half - (this.phone ? 30 : 72)), this.floor + (this.stagger && i % 2 ? (this.phone ? 64 : 78) : 20), ' translate(-50%,0)');
      else this.at(t, clamp(this.xs[i], half, this.vw - half), this.by(i) - this.r - 10, ' translate(-50%,-100%)');
    });
    return busy;
  }

  draw(s: Stage) {
    const tw = this.cord;
    s.ribbon(this.head, tw);
    s.ribbon(this.tail, tw);
    const rod: RibbonMat = { w: this.phone ? 2 : 2.6, kind: 1, a: '#cfd3d7', rough: 0.3, shadow: 0.2, sx: 10, sy: 8 };
    this.sticks.forEach((r, i) => {
      s.dot(this.xs[i] + 9, this.floor + 4, 20, [0, 0, 0], 0.2);
      s.flushDots(0);
      s.ribbon(r, rod);
      s.dot(this.xs[i], this.floor, this.phone ? 8 : 10, [0.2, 0.15, 0.13], 1);
      s.dot(this.xs[i] - 1.5, this.floor - 1.5, this.phone ? 6 : 7.6, [0.32, 0.25, 0.21], 1);
      s.flushDots(0.8);
    });
    s.ribbon(this.rib, { w: this.phone ? 3.2 : 4.2, kind: 1, a: '#d5d9dc', rough: 0.2, shadow: 0.34, sx: 10, sy: 16 });
    STOPS.forEach(([, , , tex], i) => {
      const R = this.r * (this.held === i ? 1.14 : 1);
      s.dot(this.xs[i] + 9, this.by(i) + 13, R * 1.2, [0, 0, 0], 0.24);
      s.flushDots(0);
      s.sprite(s.tex(`toys/${tex}.webp`), this.xs[i], this.by(i), R * 2.24);
    });
    // where the cord is tied on
    const x = this.rib.data[0];
    const y = this.rib.data[1];
    s.dot(x, y, tw.w * 1.5, [0.93, 0.9, 0.84], 1);
    s.flushDots(0.85);
  }
}
