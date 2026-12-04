// Fixing fence. Some wire is down, the herd wanders through the gaps, you string it back up.

import { Base, drag } from './base';
import type { Director, LayoutCtx } from '../engine/director';
import { clamp, lerp, Poly, rng, through, join, type Pt } from '../engine/math';
import { MAT, Ribbon, type RibbonMat, type Stage } from '../engine/stage';
import { Rope } from '../engine/rope';
import { sound } from '../engine/audio';

type Span = { i: number; down: boolean; a: Pt; b: Pt; top: Rope; mid: Rope; rTop: Ribbon; rMid: Ribbon; free: Pt; held: boolean; btn?: HTMLButtonElement; fixT: number };
type Cow = { x: number; y: number; side: 0 | 1; kind: number; flip: boolean; hop: number; from: Pt; to: Pt; arc: number; wait: number; graze: boolean; steps: number; goal: number; scale: number; poke: number };

const KINDS = [
  ['cow-hereford', 'cow-hereford-step', 'cow-hereford-graze'],
  ['cow-angus', 'cow-angus', 'cow-angus-graze'],
  ['cow-longhorn', 'cow-longhorn', 'cow-longhorn'],
];

export class Ranch extends Base {
  private posts: Pt[] = [];
  private spans: Span[] = [];
  private cows: Cow[] = [];
  private cordIn = new Ribbon();
  private cordOut = new Ribbon();
  private hp = 190;
  private wire: RibbonMat = MAT.wire;
  private rnd = rng(7);
  private done = false;
  private base = 0;
  private tex = (n: string) => `toys/${n}.webp`;
  private snapR = 60;
  private twIn: Float32Array = new Float32Array(0);
  private twOut: Float32Array = new Float32Array(0);
  private key = '';

  constructor() {
    super('ranch', '#a9766b');
  }
  exit = (p: boolean) => (p ? 0.04 : 0.03);

  init(d: Director) {
    super.init(d);
    this.toy.addEventListener('click', (e) => {
      // poke a cow
      const p = { x: e.pageX, y: e.pageY };
      for (let k = this.cows.length - 1; k >= 0; k--) {
        const c = this.cows[k];
        const h = this.cowH(c);
        if (Math.abs(p.x - c.x) < h * 0.55 && p.y < c.y + 8 && p.y > c.y - h) {
          c.poke = 1;
          c.graze = false;
          c.wait = 0.2;
          sound.thunk();
          d.wake(0.4);
          return;
        }
      }
    });
  }

  private cowH(c: Cow) {
    return this.hp * (this.phone ? 0.72 : 0.78) * c.scale;
  }

  place(c: LayoutCtx) {
    const { T, sec, vw, phone } = this;
    this.hp = phone ? 138 : clamp(vw * 0.135, 150, 208);
    const n = phone ? 4 : vw < 1200 ? 6 : 7;
    this.base = T.y + T.h * (phone ? 0.72 : 0.8);
    const x0 = phone ? -6 : vw * 0.02;
    const x1 = phone ? vw + 6 : vw * 0.985;
    this.posts = [];
    for (let i = 0; i < n; i++) this.posts.push({ x: lerp(x0, x1, i / (n - 1)), y: this.base + Math.sin(i * 1.7) * 4 });
    this.snapR = phone ? 62 : 84;
    const topY = (p: Pt) => p.y - this.hp * 0.83;
    const midY = (p: Pt) => p.y - this.hp * 0.5;
    const key = n + ':' + Math.round(vw) + ':' + Math.round(this.base);
    const brokenIdx = phone ? [0, 1, 2] : n === 7 ? [1, 3, 4] : [1, 2, 4];
    if (key !== this.key) {
      const prev = this.spans;
      this.key = key;
      this.spans = [];
      for (let i = 0; i < n - 1; i++) {
        const a = { x: this.posts[i].x, y: 0 };
        const b = { x: this.posts[i + 1].x, y: 0 };
        const L = b.x - a.x;
        const wasDown = prev.length === n - 1 ? prev[i].down : brokenIdx.includes(i) && !this.done;
        // broken wire hangs from the right post (the jack comes from the right) and lies toward the left one
        const s: Span = {
          i,
          down: wasDown,
          a: { x: a.x, y: topY(this.posts[i]) },
          b: { x: b.x, y: topY(this.posts[i + 1]) },
          top: null as unknown as Rope,
          mid: null as unknown as Rope,
          rTop: new Ribbon(),
          rMid: new Ribbon(),
          free: { x: lerp(b.x, a.x, 0.66), y: this.base + 16 + (i % 2) * 14 },
          held: false,
          fixT: 0,
        };
        s.top = new Rope(s.a, s.b, 17, L * (s.down ? 1.12 : 1.012));
        s.mid = new Rope({ x: a.x, y: midY(this.posts[i]) }, { x: b.x, y: midY(this.posts[i + 1]) }, 13, L * (s.down ? 1.1 : 1.016));
        if (s.down) {
          s.top.setEnd(0, s.free);
          s.mid.setEnd(0, { x: s.free.x + 16, y: s.free.y + 8 });
        }
        s.top.g = s.mid.g = 900;
        s.top.settle(90);
        s.mid.settle(90);
        this.spans.push(s);
      }
      this.toy.querySelector('.handles')!.replaceChildren();
      for (const s of this.spans) if (s.down) this.makeHandle(s);
    }
    // cord down to the right hand post, and away from the left hand one
    const R = this.posts[n - 1];
    const Lp = this.posts[0];
    const rx = R.x - (phone ? 10 : 2);
    this.twIn = through(
      [c.from, { x: c.from.x + (phone ? 2 : 10), y: lerp(sec.y, topY(R), 0.3) }, { x: rx + (phone ? -4 : 4), y: lerp(sec.y, topY(R), 0.72) }, { x: rx, y: topY(R) }],
      6,
    );
    this.twOut = through(
      [{ x: Lp.x + 6, y: topY(Lp) }, { x: Lp.x - (phone ? 2 : 16), y: lerp(topY(Lp), this.base, 0.6) }, { x: lerp(Lp.x, c.to.x, 0.4) + 6, y: this.base + 26 }, { x: c.to.x - 4, y: lerp(this.base, c.to.y, 0.6) }, c.to],
      6,
    );
    this.cordIn.set(this.twIn);
    this.cordOut.set(this.twOut);
    this.buildLine();
    this.window(sec.y + 8, sec.y + sec.h);
    if (!this.cows.length) this.seed();
    else for (const w of this.cows) w.y = this.laneY(w.side) + (w.y % 7);
  }

  private makeHandle(s: Span) {
    const b = this.handle(`Loose wire ${s.i + 1}. Drag it to the post, or press Enter to fix it.`, 'grab wirehandle');
    s.btn = b;
    let off = { x: 0, y: 0 };
    drag(b, {
      start: (p) => {
        s.held = true;
        off = { x: s.free.x - p.x, y: s.free.y - p.y };
        sound.twang(140, 0.25);
      },
      move: (p) => {
        s.free = { x: p.x + off.x, y: p.y + off.y };
        this.d.wake(0.3);
        if (Math.hypot(s.free.x - s.a.x, s.free.y - s.a.y) < this.snapR * 0.55) this.fix(s);
      },
      end: () => {
        s.held = false;
        if (!s.down) return;
        if (Math.hypot(s.free.x - s.a.x, s.free.y - s.a.y) < this.snapR) this.fix(s);
        else s.free = { x: s.free.x, y: Math.max(s.free.y, this.base + 14) };
        this.d.wake(1);
      },
    });
    b.addEventListener('click', (e) => {
      if (e.detail === 0) this.fix(s);
    });
  }

  private fix(s: Span) {
    if (!s.down) return;
    s.down = false;
    s.held = false;
    s.fixT = 1;
    s.btn?.remove();
    const L = s.b.x - s.a.x;
    s.top.seg = (L * 1.006) / (s.top.n - 1);
    s.mid.seg = (L * 1.01) / (s.mid.n - 1);
    s.top.kick(8, 0, -900);
    s.mid.kick(6, 0, 500);
    sound.twang(92 + s.i * 9, 0.75);
    sound.thunk();
    for (const c of this.cows) if (Math.abs(c.x - (s.a.x + s.b.x) / 2) < L) c.poke = 0.6;
    const left = this.spans.filter((x) => x.down).length;
    if (left) this.speak(`Wire fixed. ${left} left.`);
    else {
      this.done = true;
      this.speak('Fence fixed.');
      this.won();
      this.cows.forEach((c) => {
        if (c.side === 1) c.wait = 0.8 + this.rnd() * 2.4;
      });
    }
    this.d.wake(2.5);
  }

  private laneY(side: 0 | 1) {
    return side === 0 ? this.base - (this.phone ? 34 : 46) : this.base + (this.phone ? 58 : 74);
  }

  private seed() {
    const n = this.phone ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const x = lerp(0.12, 0.9, (i + 0.5) / n + (this.rnd() - 0.5) * 0.06) * this.vw;
      this.cows.push({
        x,
        y: this.laneY(0) + (this.rnd() - 0.5) * 22,
        side: 0,
        kind: i % 3 === 2 ? 2 : i % 2,
        flip: this.rnd() < 0.5,
        hop: 0,
        from: { x, y: 0 },
        to: { x, y: 0 },
        arc: 0,
        wait: 0.8 + i * 1.3 + this.rnd() * 3,
        graze: this.rnd() < 0.5,
        steps: 0,
        goal: x,
        scale: 0.92 + this.rnd() * 0.16,
        poke: 0,
      });
    }
  }

  private buildLine() {
    // right to left: cord, each top wire reversed, cord
    const parts: ArrayLike<number>[] = [this.twIn];
    for (let i = this.spans.length - 1; i >= 0; i--) {
      const s = this.spans[i];
      const xy = s.top.xy;
      const rev = new Float32Array(xy.length);
      for (let k = 0; k < xy.length / 2; k++) {
        rev[k * 2] = xy[xy.length - 2 - k * 2];
        rev[k * 2 + 1] = xy[xy.length - 1 - k * 2];
      }
      parts.push(rev);
      if (s.down) {
        // along the ground to the next post, then up it
        parts.push([s.a.x + 14, this.base + 2, s.a.x + 5, this.base - 30, s.a.x + 1, s.a.y]);
      }
    }
    parts.push(this.twOut);
    this.line = new Poly(join(...parts));
  }

  update(dt: number, d: Director) {
    let busy = false;
    // nobody touching anything: let them graze
    const still = d.calm || performance.now() / 1000 - d.lastInput > 4.5;
    for (const s of this.spans) {
      if (s.down) {
        const e = s.held ? s.free : s.free;
        s.top.setEnd(0, e);
        s.mid.setEnd(0, { x: e.x + 16, y: e.y + 8 });
      } else {
        // glide onto the staple
        const k = s.fixT > 0 ? 1 - Math.exp(-26 * dt) : 1;
        s.fixT = Math.max(0, s.fixT - dt * 3);
        const p = { x: lerp(s.top.xy[0], s.a.x, k), y: lerp(s.top.xy[1], s.a.y, k) };
        s.top.setEnd(0, p);
        const my = this.posts[s.i].y - this.hp * 0.5;
        s.mid.setEnd(0, { x: lerp(s.mid.xy[0], s.a.x, k), y: lerp(s.mid.xy[1], my, k) });
      }
      if (s.held || s.fixT > 0 || s.top.moving || s.mid.moving) {
        s.top.step(dt);
        s.mid.step(dt);
        if (s.down) this.floor(s);
        busy = true;
      }
      if (s.btn && s.down) this.at(s.btn, s.free.x, s.free.y);
    }
    // the jack passing makes the wire dip
    if (d.jack.chapter === d.chapters.indexOf(this) && d.jack.speed > 30 && d.jack.mode === 'ride') {
      for (const s of this.spans)
        if (!s.down && d.jack.x > s.a.x && d.jack.x < s.b.x) {
          const i = clamp(Math.round(((d.jack.x - s.a.x) / (s.b.x - s.a.x)) * (s.top.n - 1)), 1, s.top.n - 2);
          s.top.kick(i, 0, Math.min(160, d.jack.speed * 0.12));
          busy = true;
        }
    }
    if (busy) this.buildLine();

    // cows
    for (const c of this.cows) {
      if (c.poke > 0) {
        c.poke = Math.max(0, c.poke - dt * 2.2);
        busy = true;
      }
      if (c.hop > 0) {
        c.hop = Math.max(0, c.hop - dt / (c.arc > 60 ? 0.62 : 0.26));
        const t = 1 - c.hop;
        c.x = lerp(c.from.x, c.to.x, t);
        c.y = lerp(c.from.y, c.to.y, t);
        busy = true;
        if (c.hop === 0) {
          if (c.arc > 60) sound.thunk();
          c.wait = c.steps > 0 ? 0.02 : 4 + this.rnd() * 9;
          if (c.steps <= 0) c.graze = this.rnd() < 0.55;
        }
        continue;
      }
      if (still) continue;
      c.wait -= dt;
      if (c.wait > 0) {
        if (c.wait < 1) busy = true;
        continue;
      }
      busy = true;
      if (c.steps <= 0) this.plan(c);
      this.hopStep(c);
    }
    if (!busy && !still && this.cows.length) {
      // nothing moving: nap until the next cow has an idea
      const next = Math.min(...this.cows.map((c) => c.wait));
      if (!this.napping && next > 0) {
        this.napping = true;
        for (const c of this.cows) c.wait -= Math.max(0, next - 0.02);
        d.after(Math.max(60, (next - 0.02) * 1000), () => (this.napping = false));
      }
    }
    return busy;
  }
  private napping = false;

  private floor(s: Span) {
    // loose wire rests on the grass
    const y = this.base + 22;
    for (const r of [s.top, s.mid])
      for (let i = 1; i < r.n - 1; i++)
        if (r.xy[i * 2 + 1] > y) {
          r.xy[i * 2 + 1] = y;
          r.pr[i * 2] = lerp(r.pr[i * 2], r.xy[i * 2], 0.5);
        }
  }

  private plan(c: Cow) {
    const gaps = this.spans.filter((s) => s.down);
    if (this.done && c.side === 1) {
      // over it goes
      c.steps = 1;
      c.goal = c.x + (this.rnd() - 0.5) * 60;
      c.graze = false;
      c.side = 0;
      c.from = { x: c.x, y: c.y };
      c.to = { x: clamp(c.goal, 40, this.vw - 40), y: this.laneY(0) + (this.rnd() - 0.5) * 18 };
      c.arc = this.hp * 1.15;
      c.hop = 1;
      c.steps = 0;
      sound.swish();
      return;
    }
    if (c.side === 0 && gaps.length && this.rnd() < 0.55 && this.cows.filter((x) => x.side === 1).length < this.cows.length - 2) {
      const g = gaps.reduce((b, s) => (Math.abs((s.a.x + s.b.x) / 2 - c.x) < Math.abs((b.a.x + b.b.x) / 2 - c.x) ? s : b));
      const gx = lerp(g.a.x, g.b.x, 0.3);
      if (Math.abs(gx - c.x) < 46) {
        // through the gap
        c.side = 1;
        c.graze = false;
        c.from = { x: c.x, y: c.y };
        c.to = { x: gx + (this.rnd() - 0.5) * 30, y: this.laneY(1) + (this.rnd() - 0.5) * 16 };
        c.arc = 22;
        c.hop = 1;
        c.steps = 0;
        return;
      }
      c.goal = gx;
    } else {
      let best = c.x;
      let room = -1;
      for (let k = 0; k < 5; k++) {
        const x = clamp(c.x + (this.rnd() - 0.5) * (this.phone ? 190 : 480), 60, this.vw - 60);
        const near = Math.min(...this.cows.filter((o) => o !== c && o.side === c.side).map((o) => Math.abs(o.goal - x)), 999);
        if (near > room) {
          room = near;
          best = x;
        }
      }
      c.goal = best;
    }
    c.steps = Math.max(1, Math.min(5, Math.round(Math.abs(c.goal - c.x) / 30)));
  }

  private hopStep(c: Cow) {
    if (c.hop > 0) return;
    const dir = Math.sign(c.goal - c.x) || 1;
    c.flip = dir < 0;
    c.graze = false;
    c.from = { x: c.x, y: c.y };
    c.to = { x: c.x + dir * Math.min(32, Math.abs(c.goal - c.x)), y: this.laneY(c.side) + (c.y - this.laneY(c.side)) * 0.9 };
    c.arc = 11;
    c.hop = 1;
    c.steps--;
  }

  private drawCow(s: Stage, c: Cow) {
    const set = KINDS[c.kind];
    const t = c.hop > 0 ? 1 - c.hop : 0;
    const lift = c.hop > 0 ? Math.sin(t * Math.PI) * c.arc : c.poke > 0 ? Math.abs(Math.sin(c.poke * 9)) * 10 * c.poke : 0;
    const rot = c.hop > 0 ? Math.sin(t * Math.PI * 2) * (c.arc > 60 ? 0.22 : 0.07) * (c.flip ? 1 : -1) : 0;
    const name = c.graze && c.hop === 0 && c.poke === 0 ? set[2] : c.hop > 0 && t < 0.5 ? set[1] : set[0];
    s.sprite(s.tex(this.tex(name)), c.x, c.y - lift, this.cowH(c) * 1.28, { ay: 0.905, ax: 0.46, flip: c.flip, rot });
  }

  draw(s: Stage) {
    s.ribbon(this.cordIn, this.cord);
    s.ribbon(this.cordOut, this.cord);
    const back = this.cows.filter((c) => c.side === 0 && !(c.hop > 0 && c.arc > 60)).sort((a, b) => a.y - b.y);
    for (const c of back) this.drawCow(s, c);
    const post = s.tex(this.tex('post'));
    this.posts.forEach((p, i) => s.sprite(post, p.x, p.y, this.hp * 1.25, { ay: 0.872, rot: Math.sin(i * 2.3) * 0.02 }));
    const barb = s.tex(this.tex('barb'));
    for (const q of this.spans) {
      q.rTop.set(q.top.xy);
      q.rMid.set(q.mid.xy);
      s.ribbon(q.rMid, this.wire);
      s.ribbon(q.rTop, this.wire);
    }
    const bs = this.phone ? 15 : 19;
    for (const q of this.spans)
      for (const r of [q.top, q.mid]) {
        const n = r.n;
        for (let i = 2; i < n - 1; i += 3) {
          const x = r.xy[i * 2];
          const y = r.xy[i * 2 + 1];
          const a = Math.atan2(r.xy[i * 2 + 3] - r.xy[i * 2 - 1], r.xy[i * 2 + 2] - r.xy[i * 2 - 2]);
          s.sprite(barb, x, y, bs, { rot: a });
        }
      }
    // staples
    for (const p of this.posts) {
      for (const k of [0.83, 0.5]) {
        s.dot(p.x, p.y - this.hp * k, 3.4, [0.75, 0.78, 0.8], 1);
        s.dot(p.x + 0.8, p.y - this.hp * k + 1, 1.6, [0.3, 0.3, 0.32], 0.8);
      }
    }
    s.flushDots(0.55);
    // each loose end, and where it belongs
    for (const q of this.spans)
      if (q.down) {
        s.dot(q.free.x, q.free.y, 17, [0.97, 0.94, 0.89], 0.26);
        s.dot(q.free.x, q.free.y, 5.5, [0.97, 0.94, 0.89], 1);
        s.dot(q.a.x, q.a.y, q.held ? 19 : 12, [0.97, 0.94, 0.89], q.held ? 0.5 : 0.2);
      }
    s.flushDots(0.86);
    const front = this.cows.filter((c) => c.side === 1 || (c.hop > 0 && c.arc > 60)).sort((a, b) => a.y - b.y);
    for (const c of front) this.drawCow(s, c);
  }
}
