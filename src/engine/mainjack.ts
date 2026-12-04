// The jack you follow. It seats itself as the asterisk in the hero, then rolls along the line as you scroll.
// You can grab it, throw it, and it always finds its way back.

import type { Director } from './director';
import { clamp, damp, lerp, qAsterisk, qAxis, qMul, qNorm, qSlerp, smooth, type Quat } from './math';
import { JackProgram, STEEL, jackLin } from './jack';
import { sound } from './audio';

type Mode = 'ride' | 'held' | 'free';

export class Jack {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  r = 44;
  q: Quat = qAsterisk(-0.17);
  mode: Mode = 'ride';
  /** arc length position along the joined line */
  s = 0;
  private sv = 0;
  private lens: number[] = [];
  private offs: number[] = [];
  private spin = [0, 0, 0];
  private canvas: HTMLCanvasElement;
  private btn: HTMLButtonElement;
  private gl: WebGL2RenderingContext | null = null;
  private prog: JackProgram | null = null;
  private size = 280;
  private col = jackLin(STEEL);
  private paper: [number, number, number] = [0.1, 0.2, 0.5];
  private grab = { dx: 0, dy: 0, lx: 0, ly: 0, t: 0, moved: 0 };
  private freeT = 0;
  private wob = 0; // idle wobble energy
  private scale = 1;
  shown = true;
  get drawable() {
    return !!this.prog?.ok;
  }
  get whenReady() {
    return this.prog?.ready ?? Promise.resolve();
  }
  chapter = 0;
  t = 0;
  seat = { x: 0, y: 0, r: 44 };
  seatBlend = 1; // 1 = fully seated in the hero
  onPoke: () => void = () => {};
  speed = 0;
  mul = 1; // size multiplier a chapter can drive (the comet shrinks it to a point)
  settle = 0; // 1 = sitting as the last asterisk
  settleR = 26;
  private lostCtx = false;
  private offX = 0; // left over from a throw, closes back onto the cord
  private offY = 0;
  private intro = -1; // seconds until the drop, then time in it
  private dropT = 0;

  constructor(
    private d: Director,
    private el: HTMLElement,
  ) {
    this.canvas = el.querySelector('canvas')!;
    this.btn = el.querySelector('button')!;
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (gl) {
      this.gl = gl;
      const init = () => {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        this.prog = new JackProgram(gl);
        this.prog.ready.then(() => d.wake(0.2)).catch(() => {});
      };
      init();
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lostCtx = true;
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.lostCtx = false;
        init();
        d.wake(0.2);
      });
    }
    const b = this.btn;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      b.setPointerCapture(e.pointerId);
      this.mode = 'held';
      this.grab = { dx: this.x - e.pageX, dy: this.y - e.pageY, lx: e.pageX, ly: e.pageY, t: performance.now(), moved: 0 };
      this.vx = this.vy = 0;
      b.classList.add('held');
      d.wake(0.2);
    });
    b.addEventListener('pointermove', (e) => {
      if (this.mode !== 'held') {
        if (e.pointerType === 'mouse') {
          this.wob = Math.min(1, this.wob + 0.06);
          d.wake(0.3);
        }
        return;
      }
      const now = performance.now();
      const dt = Math.max(0.008, (now - this.grab.t) / 1000);
      const mx = e.pageX - this.grab.lx;
      const my = e.pageY - this.grab.ly;
      this.grab.moved += Math.hypot(mx, my);
      this.vx = lerp(this.vx, mx / dt, 0.5);
      this.vy = lerp(this.vy, my / dt, 0.5);
      this.grab.lx = e.pageX;
      this.grab.ly = e.pageY;
      this.grab.t = now;
      const nx = e.pageX + this.grab.dx;
      const ny = e.pageY + this.grab.dy;
      this.spin = [(-(ny - this.y) / this.r) * 18, ((nx - this.x) / this.r) * 18, this.spin[2] * 0.9];
      this.x = nx;
      this.y = ny;
      d.wake(0.2);
    });
    const up = (e: PointerEvent) => {
      if (this.mode !== 'held') return;
      b.classList.remove('held');
      const stale = performance.now() - this.grab.t > 90;
      if (stale) this.vx = this.vy = 0;
      if (this.grab.moved < 7 || e.type === 'pointercancel') {
        this.poke();
        return;
      }
      const sp = Math.hypot(this.vx, this.vy);
      const k = sp > 2600 ? 2600 / sp : 1;
      this.vx *= k;
      this.vy *= k;
      this.mode = 'free';
      this.freeT = 0;
      this.spin = [this.vy / this.r, this.vx / this.r, (this.vx / this.r) * 0.3];
      this.onPoke();
      d.wake(0.3);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('click', (e) => {
      // keyboard activation only; pointer pokes are handled above
      if (e.detail === 0) this.poke();
    });
  }

  /** first arrival: fall in from above and land in the seat */
  drop(delay: number) {
    if (this.d.calm || scrollY > 40) return;
    this.intro = delay;
    this.dropT = 0;
  }

  /** A little hop and a spin. */
  poke() {
    this.mode = 'free';
    this.freeT = 0;
    this.vx = (Math.random() - 0.5) * 260;
    this.vy = -620;
    this.spin = [9, 5 * Math.sign(Math.random() - 0.5), 6];
    sound.tink(0.9);
    this.onPoke();
    this.d.wake(0.4);
  }

  relayout() {
    this.lens = this.d.chapters.map((c) => c.line.total);
    this.offs = [];
    let o = 0;
    for (const l of this.lens) {
      this.offs.push(o);
      o += l;
    }
    this.r = this.d.phone ? 30 : clamp(this.d.vw * 0.029, 34, 46);
    const px = Math.ceil(this.r * 5.2);
    if (px !== this.size || !this.canvas.width) {
      this.size = px;
      const dpr = Math.min((window as unknown as { __dprCap?: number }).__dprCap ?? 2, window.devicePixelRatio || 1);
      this.canvas.width = this.canvas.height = Math.round(px * dpr);
      this.canvas.style.width = this.canvas.style.height = px + 'px';
      this.canvas.style.marginLeft = this.canvas.style.marginTop = -px / 2 + 'px';
    }
    const bs = Math.max(48, this.r * 2);
    this.btn.style.width = this.btn.style.height = bs + 'px';
    this.btn.style.marginLeft = this.btn.style.marginTop = -bs / 2 + 'px';
  }

  /** snap to where the scroll says, no animation */
  place() {
    const { i, t } = this.d.locate(scrollY);
    this.s = this.offs[i] + t * this.lens[i];
    this.sv = 0;
    this.chapter = i;
    this.t = t;
    const p = this.target();
    this.x = p.x;
    this.y = p.y;
    const c = this.d.chapters[i];
    this.paper = this.d.stage.lin(c.paper).slice() as [number, number, number];
  }

  private cur = { x: 0, y: 0, tx: 1, ty: 0 };
  /** where the jack should sit right now, from s */
  private target() {
    const { offs, lens } = this;
    let i = offs.length - 1;
    while (i > 0 && this.s < offs[i]) i--;
    const c = this.d.chapters[i];
    const local = clamp(this.s - offs[i], 0, lens[i]);
    c.line.at(local, this.cur);
    this.chapter = i;
    this.t = lens[i] ? local / lens[i] : 0;
    // sit on top of the line: lift along the upward normal
    const { tx, ty } = this.cur;
    let nx = ty;
    let ny = -tx;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const up = smooth(0.1, 0.5, Math.abs(tx)); // on steep runs, ride the line itself
    const roll = this.s / (this.r * 0.8);
    const bump = 0.62 + 0.16 * Math.abs(Math.sin(roll * 1.5));
    const lift = (this.r * bump * up + (c.bob ? c.bob(this.t) : 0)) * (1 - this.settle);
    return { x: this.cur.x + nx * lift, y: this.cur.y + ny * lift };
  }

  update(dt: number): boolean {
    const d = this.d;
    const { i, t } = d.locate(d.scroll);
    const goal = this.offs[i] + t * this.lens[i];
    let busy = false;
    // ride: critically damped spring on arc length, so it rolls and settles
    const before = this.s;
    if (d.calm) {
      this.s = goal;
      this.sv = 0;
    } else {
      const f = 9;
      const n = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / n;
      for (let k = 0; k < n; k++) {
        this.sv += (f * f * (goal - this.s) - 2 * f * this.sv) * h;
        this.s += this.sv * h;
      }
      if (Math.abs(goal - this.s) < 0.2 && Math.abs(this.sv) < 1) {
        this.s = goal;
        this.sv = 0;
      } else busy = true;
    }
    const ds = this.s - before;
    this.speed = Math.abs(ds) / dt;
    const px = this.x;
    const py = this.y;
    const tgt = this.target();

    // seat in the hero: blends from the asterisk position to the line as you leave the top
    const seat = this.seat;
    const inHero = this.chapter === 0 && seat.x > 0;
    const sb = inHero ? 1 - smooth(0.02, 0.2, this.t) : 0;
    this.seatBlend = d.calm ? (sb > 0.5 ? 1 : 0) : damp(this.seatBlend, sb, 9, dt);
    if (Math.abs(this.seatBlend - sb) > 0.002) busy = true;
    const e = smooth(0, 1, this.seatBlend);
    const hopArc = Math.sin(Math.PI * e) * 46;
    const tx = lerp(tgt.x, seat.x, e);
    const ty = lerp(tgt.y, seat.y, e) - hopArc;

    if (this.intro >= 0 && this.mode !== 'held') {
      busy = true;
      this.intro -= dt;
      if (this.intro < 0) this.intro = 0;
      if (this.intro === 0) this.dropT += dt;
      const T = 0.95;
      const t = clamp(this.dropT / T);
      // drop with two bounces
      const n1 = 7.5625;
      const b = t < 1 / 2.75 ? n1 * t * t : t < 2 / 2.75 ? n1 * (t - 1.5 / 2.75) ** 2 + 0.75 : t < 2.5 / 2.75 ? n1 * (t - 2.25 / 2.75) ** 2 + 0.9375 : n1 * (t - 2.625 / 2.75) ** 2 + 0.984375;
      this.x = tx;
      this.y = lerp(d.scroll - 120, ty, b);
      if (t < 0.8) this.q = qNorm(qMul(qAxis(0.6, 0.5, 1, dt * 9 * (1 - t)), this.q));
      if (t >= 1) this.intro = -1;
    } else if (this.mode === 'held') {
      busy = true;
    } else if (this.mode === 'free') {
      busy = true;
      this.freeT += dt;
      const pull = smooth(0.45, 1.25, this.freeT);
      // gravity hands over to the cord as the cord gathers the jack back in
      this.vy += 2100 * dt * (1 - pull);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const L = this.r * 0.9;
      const R = d.vw - this.r * 0.9;
      const B = d.scroll + d.vh - this.r * 0.9;
      const T = d.scroll + this.r * 0.9;
      let hit = 0;
      if (this.x < L) {
        this.x = L;
        hit = Math.abs(this.vx);
        this.vx = Math.abs(this.vx) * 0.62;
      } else if (this.x > R) {
        this.x = R;
        hit = Math.abs(this.vx);
        this.vx = -Math.abs(this.vx) * 0.62;
      }
      if (this.y > B) {
        this.y = B;
        hit = Math.abs(this.vy);
        this.vy = -Math.abs(this.vy) * 0.55;
        this.vx *= 0.86;
      } else if (this.y < T) {
        this.y = T;
        this.vy = Math.abs(this.vy) * 0.5;
      }
      if (hit > 120) {
        sound.tink(clamp(hit / 1400));
        this.spin = [this.spin[0] * 0.7 + (Math.random() - 0.5) * 8, this.spin[1] * 0.7 + this.vx / this.r / 3, this.spin[2] * 0.7];
      }
      // gather it back in
      if (pull > 0) {
        this.x = damp(this.x, tx, 11 * pull, dt);
        this.y = damp(this.y, ty, 11 * pull, dt);
        this.vx *= 1 - 0.12 * pull;
        this.vy *= 1 - 0.16 * pull;
      }
      // back on the cord, even if the page is still moving; whatever distance is left closes smoothly
      if (this.freeT > 1.25 && (Math.hypot(this.x - tx, this.y - ty) < 4 || this.freeT > 2.2)) {
        this.mode = 'ride';
        this.vx = this.vy = 0;
        this.offX = this.x - tx;
        this.offY = this.y - ty;
      }
    } else {
      this.offX *= Math.exp(-10 * dt);
      this.offY *= Math.exp(-10 * dt);
      if (Math.abs(this.offX) + Math.abs(this.offY) < 0.3) this.offX = this.offY = 0;
      else busy = true;
      this.x = tx + this.offX;
      this.y = ty + this.offY;
    }

    // rotation: roll with distance travelled, tumble a little so the third axis shows
    if (this.mode === 'held' || this.mode === 'free') {
      const [a, b, c] = this.spin;
      const w = Math.hypot(a, b, c);
      if (w > 0.01) this.q = qNorm(qMul(qAxis(a, b, c, w * dt), this.q));
      this.spin = [damp(a, 0, 1.1, dt), damp(b, 0, 1.1, dt), damp(c, 0, 1.1, dt)];
    } else if (!d.calm) {
      const dx = this.x - px;
      const dist = Math.hypot(dx, this.y - py) * (dx < 0 ? -1 : 1);
      const roll = dist / (this.r * 0.8);
      if (Math.abs(roll) > 1e-4) {
        this.q = qNorm(qMul(qAxis(0, 0, 1, -roll), this.q));
        this.q = qNorm(qMul(qAxis(this.cur.tx, -this.cur.ty, 0, roll * 0.42), this.q));
      }
    }
    // seated: settle into the asterisk pose, with a wobble when hovered
    if (this.seatBlend > 0.55 && this.mode !== 'held' && this.mode !== 'free') {
      const a = -0.17 + Math.sin(d.now * 9) * 0.22 * this.wob;
      const rest = qMul(qAxis(0.3, 1, 0, Math.sin(d.now * 7) * 0.28 * this.wob), qAsterisk(a));
      this.q = d.calm ? qAsterisk(-0.17) : qSlerp(this.q, rest, 1 - Math.exp(-8 * dt));
      busy ||= Math.abs(this.q[0] - rest[0]) + Math.abs(this.q[1] - rest[1]) > 0.003;
    }
    if (this.settle > 0.05 && this.mode === 'ride') {
      const rest = qAsterisk(-0.17 + Math.sin(d.now * 9) * 0.2 * this.wob);
      this.q = d.calm ? rest : qSlerp(this.q, rest, 1 - Math.exp(-9 * this.settle * dt));
    }
    this.wob = damp(this.wob, 0, 1.6, dt);
    if (this.wob > 0.02) busy = true;
    else this.wob = 0;

    // steel picks up whatever sky it is under
    const c = d.chapters[this.chapter];
    const pa = d.stage.lin(c.paper);
    for (let j = 0; j < 3; j++) this.paper[j] = damp(this.paper[j], pa[j], 8, dt);
    c.pass?.(d, this.t);
    this.yieldTo(busy);
    const ts = this.mode === 'held' ? 1.12 : 1;
    this.scale = damp(this.scale, ts, 14, dt);
    return busy;
  }

  private yx = 0;
  private yy = 0;
  private yt = 0;
  /** if a link or a toy handle is under the jack, let the pointer through to it */
  private yieldTo(moving: boolean) {
    const now = this.d.now;
    if (this.mode === 'held' || (moving && now - this.yt < 0.3)) return;
    const vx = this.x - scrollX;
    const vy = this.y - this.d.scroll;
    if (Math.abs(vx - this.yx) + Math.abs(vy - this.yy) < 3 && now - this.yt < 0.5) return;
    this.yx = vx;
    this.yy = vy;
    this.yt = now;
    if (vy < -60 || vy > this.d.vh + 60) return;
    let blocked = false;
    for (const [ox, oy] of [
      [0, 0],
      [-18, 0],
      [18, 0],
      [0, -18],
      [0, 18],
    ])
      for (const e of document.elementsFromPoint(vx + ox, vy + oy)) {
        if (e === this.btn || this.el.contains(e)) continue;
        if (e.closest('a,button,textarea,input,label')) blocked = true;
        break;
      }
    this.btn.style.pointerEvents = blocked ? 'none' : '';
  }

  hide(v: boolean) {
    this.shown = !v;
    this.el.style.visibility = v ? 'hidden' : '';
  }

  draw() {
    const { gl, prog } = this;
    this.el.style.transform = `translate3d(${(this.x - this.d.ox).toFixed(2)}px,${(this.y - this.d.oy).toFixed(2)}px,0)`;
    if (!gl || !prog || this.lostCtx || !this.shown) return;
    const s = this.size;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    let seatR = lerp(this.r, this.seat.r || this.r, smooth(0, 1, this.seatBlend));
    seatR = lerp(seatR, this.settleR, this.settle) * this.mul;
    prog.draw(s, s, s / 2, s / 2, Math.min(seatR * this.scale, s * 0.3), this.q, this.col, STEEL.m, this.paper, (0.4 - 0.14 * Math.max(this.seatBlend, this.settle)) * this.mul, this.canvas.width / s);
  }
}
