// A tin can on the end of the cord. Reach for a way to get in touch and the can rings down the line;
// the jack sits down next to its footnote.

import { Base } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, smooth, through, join, type Pt } from '../engine/math';
import { Ribbon, type Stage } from '../engine/stage';
import { sound } from '../engine/audio';

const M = 48;

export class Contact extends Base {
  private can: Pt = { x: 0, y: 0 };
  private ch = 240;
  private u = new Float32Array(M);
  private v = new Float32Array(M);
  private moving = 0;
  private rope = new Ribbon();
  private A: Pt = { x: 0, y: 0 };
  private B: Pt = { x: 0, y: 0 };
  private bits: { t: number }[] = [];
  private jump: Float32Array = new Float32Array(0);
  private ropeXY = new Float32Array(M * 2);
  private dirty = true;
  seat = { x: 0, y: 0, r: 26 };

  constructor() {
    super('contact', '#1d2236');
  }
  exit = () => 0.5;

  init(d: Director) {
    super.init(d);
    const ring = (pulses: number, f: number) => {
      this.kick(M - 5, f);
      for (let i = 0; i < pulses; i++) d.after(i * 130, () => this.bits.length < 12 && this.bits.push({ t: 0 }));
      this.won();
      d.wake(1.4);
    };
    for (const a of this.el.querySelectorAll<HTMLAnchorElement>('.can a')) {
      a.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        ring(1, 320);
        sound.tink(0.22);
      });
      a.addEventListener('focus', () => ring(1, 320));
      a.addEventListener('click', () => {
        ring(3, 900);
        sound.twang(120, 0.7);
      });
    }
  }

  private kick(i: number, f: number) {
    for (let k = -4; k <= 4; k++) if (i + k > 0 && i + k < M - 1) this.v[i + k] -= f * Math.exp((-k * k) / 5);
    this.moving = 1.4;
  }

  place(c: LayoutCtx) {
    const { sec, phone, vw } = this;
    this.ch = phone ? 146 : clamp(vw * 0.19, 200, 310);
    const cta = c.rect('.can');
    this.can = phone ? { x: vw * 0.7, y: cta.y - 66 } : { x: Math.min(vw - this.ch * 0.8, cta.x + cta.w + this.ch * 1.1), y: cta.y + cta.h * 0.5 };
    this.A = c.from;
    this.B = { x: this.can.x + this.ch * 0.55, y: this.can.y - this.ch * 0.05 };
    const f = c.rect('.seat2');
    this.seat = { x: f.x + f.w * 0.5, y: f.y + f.h * 0.46, r: f.h * 0.5 };
    const top = this.can.y - this.ch * 0.5;
    const links = c.rect('.links');
    const under = links.y + links.h + (phone ? 10 : 34);
    this.jump = through(
      phone
        ? [
            this.B,
            { x: this.B.x - this.ch * 0.2, y: top - 14 },
            { x: this.can.x - 6, y: top - 30 },
            { x: vw - 18, y: this.can.y + this.ch * 0.62 },
            { x: vw - 15, y: lerp(this.can.y, under, 0.5) },
            { x: vw - 26, y: under - 30 },
            { x: lerp(vw, this.seat.x, 0.7), y: under + 4 },
            { x: this.seat.x, y: this.seat.y },
          ]
        : [
            this.B,
            { x: this.B.x - this.ch * 0.16, y: top - 16 },
            { x: this.can.x - this.ch * 0.06, y: top - 46 },
            { x: this.can.x - this.ch * 0.56, y: top + 6 },
            { x: this.can.x - this.ch * 0.66, y: this.can.y + this.ch * 0.4 },
            { x: this.can.x - this.ch * 0.74, y: under - 26 },
            { x: lerp(this.can.x - this.ch * 0.74, this.seat.x, 0.3), y: under },
            { x: lerp(this.can.x - this.ch * 0.74, this.seat.x, 0.86), y: under + 2 },
            { x: this.seat.x, y: this.seat.y },
          ],
      6,
    );
    this.build();
    // arrive before the very bottom of the page, whatever the screen height
    const maxFocus = document.documentElement.scrollHeight - this.vh + this.vh * 0.56;
    this.window(sec.y + 8, Math.min(sec.y + sec.h, maxFocus) - 24);
  }

  private build() {
    const xy = this.ropeXY;
    const nx = -(this.B.y - this.A.y);
    const ny = this.B.x - this.A.x;
    const l = Math.hypot(nx, ny) || 1;
    // the cord arrives from above going straight down, so the line curves out of that instead of turning a corner
    const C = { x: this.A.x, y: this.A.y + Math.min(Math.abs(this.B.y - this.A.y) * 0.55, 260) };
    for (let i = 0; i < M; i++) {
      const f = i / (M - 1);
      const g = 1 - f;
      const sag = Math.sin(f * Math.PI) * 10;
      xy[i * 2] = g * g * this.A.x + 2 * g * f * C.x + f * f * this.B.x + (nx / l) * this.u[i] - sag * 0.4;
      xy[i * 2 + 1] = g * g * this.A.y + 2 * g * f * C.y + f * f * this.B.y + (ny / l) * this.u[i] + sag;
    }
    this.rope.set(xy);
    this.line = new Poly(join(xy, this.jump));
    this.dirty = false;
  }

  pass(d: Director, t: number) {
    // sit down as an asterisk
    const e = smooth(0.93, 1, t);
    d.jack.settle = e;
    d.jack.settleR = this.seat.r;
  }
  leave(d: Director) {
    d.jack.settle = 0;
  }

  update(dt: number) {
    let busy = false;
    if (this.moving > 0) {
      this.moving -= dt;
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      for (let s = 0; s < n; s++) {
        for (let i = 1; i < M - 1; i++) this.v[i] += (30000 * (this.u[i - 1] + this.u[i + 1] - 2 * this.u[i]) - 6 * this.v[i]) * h;
        for (let i = 1; i < M - 1; i++) this.u[i] += this.v[i] * h;
      }
      if (this.moving <= 0) {
        this.u.fill(0);
        this.v.fill(0);
      }
      this.dirty = true;
      busy = true;
    }
    for (const b of this.bits) b.t += dt / 1.2;
    if (this.bits.length) {
      this.bits = this.bits.filter((b) => b.t < 1);
      busy = true;
    }
    if (this.dirty) this.build();
    return busy;
  }

  draw(s: Stage) {
    s.ribbon(this.rope, this.cord);
    if (this.bits.length) {
      const p = new Poly(this.ropeXY);
      for (const b of this.bits) {
        const at = p.at((1 - b.t) * p.total);
        s.dot(at.x, at.y, this.phone ? 5 : 6.4, [0.89, 0.73, 0.55], 1 - smooth(0.8, 1, b.t));
      }
      s.flushDots(0.82);
    }
    const c = this.can;
    s.dot(c.x + 16, c.y + this.ch * 0.46, this.ch * 0.42, [0, 0, 0], 0.3);
    s.flushDots(0);
    s.sprite(s.tex('toys/can.webp'), c.x, c.y, this.ch * 1.12, { flip: true });
  }
}
