// A bird on a wire. Pluck a tune, wait, and it sings it back in 8-bit.

import { Base } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, smooth, through, join, type Pt } from '../engine/math';
import { MAT, Ribbon, type Stage } from '../engine/stage';
import { chip, sound } from '../engine/audio';

const NOTES = [262, 294, 330, 392, 440, 523, 587, 659]; // pentatonic
const NAMES = ['C', 'D', 'E', 'G', 'A', 'high C', 'high D', 'high E'];
const M = 72; // points on the wire
const CREAM: [number, number, number] = [0.97, 0.94, 0.89];

type Pix = { x: number; y: number; vx: number; vy: number; life: number; s: number };

export class Mockingbird extends Base {
  private u = new Float32Array(M); // displacement
  private v = new Float32Array(M);
  private x0 = 0;
  private x1 = 0;
  private wy = 0;
  private sag = 26;
  private wire = new Ribbon();
  private inR = new Ribbon();
  private outR = new Ribbon();
  private tune: { n: number; t: number }[] = [];
  private lastPluck = -10;
  private reply: { n: number; t: number }[] | null = null;
  private replyT = 0;
  private replyI = 0;
  private beak = 0;
  private hop = 0;
  private birdS = 0.7;
  private birdH = 120;
  private pix: Pix[] = [];
  private moving = 0;
  private listening = 0;
  private timer = 0;
  private inXY: Float32Array = new Float32Array(0);
  private outXY: Float32Array = new Float32Array(0);
  private dirty = true;

  constructor() {
    super('mockingbird', '#3f3e56');
  }
  exit = (p: boolean) => (p ? 0.94 : 0.92);

  init(d: Director) {
    super.init(d);
    const box = this.toy.querySelector('.keys')!;
    NOTES.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.setAttribute('aria-label', `Pluck ${NAMES[i]}`);
      const hit = (e: Event) => {
        const pe = e as PointerEvent;
        const r = b.getBoundingClientRect();
        this.pluck(i, pe.clientX ? (pe.clientX - r.left) / r.width : 0.5);
      };
      b.addEventListener('pointerdown', (e) => {
        if (!e.button) hit(e);
      });
      b.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse' && e.buttons === 1) hit(e);
      });
      b.addEventListener('click', (e) => {
        if (e.detail === 0) hit(e);
      });
      box.append(b);
    });
  }

  private pluck(i: number, f = 0.5) {
    if (this.reply) return;
    const now = performance.now() / 1000;
    if (now - this.lastPluck > 6) this.tune = [];
    if (this.tune.length >= 12) this.tune.shift();
    this.tune.push({ n: i, t: now });
    this.lastPluck = now;
    sound.pluck(NOTES[i], 0.5);
    const c = clamp(Math.round(((i + f) / NOTES.length) * (M - 1)), 3, M - 4);
    for (let k = -6; k <= 6; k++) {
      const j = c + k;
      if (j > 0 && j < M - 1) this.v[j] -= 620 * Math.exp((-k * k) / 8);
    }
    this.moving = 1.6;
    this.listening = 1;
    this.burst(lerp(this.x0, this.x1, (i + f) / NOTES.length), this.wy + this.sag * 0.6, i, 2);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.answer(), 1250);
    this.d.wake(1.8);
  }

  private answer() {
    if (!this.tune.length) return;
    const t0 = this.tune[0].t;
    this.reply = this.tune.map((x) => ({ n: x.n, t: Math.min(8, x.t - t0) }));
    this.replyT = -0.2;
    this.replyI = 0;
    this.speak('The mockingbird sings it back.');
    this.d.wake(this.reply[this.reply.length - 1].t + 2);
  }

  private burst(x: number, y: number, n: number, k: number) {
    if (this.d.calm) k = 1;
    for (let i = 0; i < k; i++) this.pix.push({ x, y, vx: (Math.random() - 0.5) * 60 + (n - 3.5) * 6, vy: -70 - Math.random() * 60 - n * 8, life: 1.15, s: this.phone ? 3.5 : 4.5 });
    if (this.pix.length > 80) this.pix.splice(0, this.pix.length - 80);
  }

  place(c: LayoutCtx) {
    const { T, sec, vw, phone } = this;
    this.x0 = phone ? -10 : Math.max(-10, vw * 0.02);
    this.x1 = phone ? vw + 10 : vw * 0.985;
    this.wy = T.y + T.h * (phone ? 0.54 : 0.66);
    this.sag = phone ? 18 : 30;
    this.birdH = phone ? 116 : clamp(vw * 0.11, 120, 172);
    this.birdS = phone ? 0.66 : 0.72;
    const end = sec.y + sec.h;
    this.inXY = through([c.from, { x: c.from.x - (phone ? 2 : 14), y: lerp(sec.y, this.wy, 0.35) }, { x: this.x0 + (phone ? 12 : 30), y: lerp(sec.y, this.wy, 0.78) }, { x: this.x0, y: this.wy }], 6);
    this.outXY = through([{ x: this.x1, y: this.wy }, { x: this.x1 - (phone ? 14 : 22), y: lerp(this.wy, end, 0.35) }, { x: c.to.x + 4, y: lerp(this.wy, end, 0.72) }, c.to], 6);
    this.inR.set(this.inXY);
    this.outR.set(this.outXY);
    this.build();
    this.window(sec.y + 8, end);
    const kbox = this.toy.querySelector<HTMLElement>('.keys')!;
    kbox.style.left = `${Math.max(0, this.x0) - T.x}px`;
    kbox.style.width = `${Math.min(vw, this.x1) - Math.max(0, this.x0)}px`;
    kbox.style.top = `${this.wy - T.y - 44}px`;
  }

  private py(i: number) {
    const f = i / (M - 1);
    return this.wy + Math.sin(f * Math.PI) * this.sag + this.u[i];
  }

  private build() {
    const xy = new Float32Array(M * 2);
    for (let i = 0; i < M; i++) {
      xy[i * 2] = lerp(this.x0, this.x1, i / (M - 1));
      xy[i * 2 + 1] = this.py(i);
    }
    this.wire.set(xy);
    this.line = new Poly(join(this.inXY, xy, this.outXY));
    this.dirty = false;
  }

  update(dt: number, d: Director) {
    let busy = false;
    // wave on the wire
    if (this.moving > 0) {
      this.moving -= dt;
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      for (let s = 0; s < n; s++) {
        for (let i = 1; i < M - 1; i++) {
          const a = 26000 * (this.u[i - 1] + this.u[i + 1] - 2 * this.u[i]) - 60 * this.u[i] - 5.5 * this.v[i];
          this.v[i] += a * h;
        }
        for (let i = 1; i < M - 1; i++) this.u[i] += this.v[i] * h;
      }
      if (this.moving <= 0) {
        this.u.fill(0);
        this.v.fill(0);
      }
      this.dirty = true;
      busy = true;
    }
    if (d.jack.chapter === d.chapters.indexOf(this) && d.jack.mode === 'ride' && d.jack.speed > 60) {
      const i = Math.round(((d.jack.x - this.x0) / (this.x1 - this.x0)) * (M - 1));
      if (i > 2 && i < M - 3) {
        this.v[i] += Math.min(90, d.jack.speed * 0.05);
        this.moving = Math.max(this.moving, 0.6);
      }
    }
    if (this.reply) {
      busy = true;
      this.replyT += dt;
      while (this.replyI < this.reply.length && this.replyT >= this.reply[this.replyI].t) {
        const { n } = this.reply[this.replyI++];
        chip(NOTES[n], 0.16);
        this.beak = 1;
        this.hop = Math.max(this.hop, 0.5);
        const p = this.birdAt();
        this.burst(p.x + this.birdH * 0.8, p.y - this.birdH * 1.0, n, 4);
      }
      if (this.replyI >= this.reply.length && this.replyT > this.reply[this.reply.length - 1].t + 0.5) {
        this.reply = null;
        this.tune = [];
        this.won();
      }
    }
    if (this.beak > 0) {
      this.beak = Math.max(0, this.beak - dt * 5.5);
      busy = true;
    }
    if (this.hop > 0) {
      this.hop = Math.max(0, this.hop - dt * 2.6);
      busy = true;
    }
    if (this.listening > 0) {
      this.listening = Math.max(0, this.listening - dt * 0.6);
      busy = true;
    }
    for (const p of this.pix) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
    }
    if (this.pix.length) {
      this.pix = this.pix.filter((p) => p.life > 0);
      busy = true;
    }
    if (this.dirty) this.build();
    return busy;
  }

  private birdAt(): Pt {
    const i = Math.round(this.birdS * (M - 1));
    return { x: lerp(this.x0, this.x1, this.birdS), y: this.py(i) };
  }

  draw(s: Stage, d: Director) {
    const pole = s.tex('toys/pole.webp');
    const ph = Math.min(this.phone ? 400 : 620, (this.sec.y + this.sec.h - this.wy) * 1.04);
    s.sprite(pole, this.x0 + (this.phone ? 4 : 14), this.wy - ph * 0.1, ph, { ay: 0.055, ax: 0.5 });
    s.sprite(pole, this.x1 - (this.phone ? 4 : 14), this.wy - ph * 0.1, ph, { ay: 0.055, ax: 0.5, flip: true });
    s.ribbon(this.inR, this.cord);
    s.ribbon(this.outR, this.cord);
    s.ribbon(this.wire, this.phone ? { ...MAT.cable, w: 2.6 } : { ...MAT.cable, w: 3.4 });
    const b = this.birdAt();
    const name = this.beak > 0.25 ? 'bird-sing' : this.hop > 0.5 ? 'bird-hop' : 'bird';
    const bob = this.hop > 0 ? Math.sin((1 - this.hop) * Math.PI) * 12 : 0;
    const tilt = this.listening > 0 && !this.reply ? Math.sin(d.now * 5) * 0.05 * this.listening - 0.05 * this.listening : 0;
    const H = this.birdH;
    s.sprite(s.tex(`toys/${name}.webp`), b.x + 12, b.y + 16 - bob, H * 1.5, { ay: 0.885, ax: 0.56, alpha: 0.2, tint: [0, 0, 0, 1] });
    s.sprite(s.tex(`toys/${name}.webp`), b.x, b.y - bob + 2, H * 1.5, { ay: 0.885, ax: 0.56, rot: tilt });
    // square pixels, because 8-bit
    for (const p of this.pix) s.square(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.s, CREAM, smooth(0, 0.5, p.life) * 0.9);
    s.flushSquares();
  }
}
