// Runs the page: one canvas for string and toys, one small canvas for the jack, one frame loop that stops when nothing moves.

import { Stage } from './stage';
import { clamp, hexLin, Poly, type Pt, type Rect } from './math';
import { Jack } from './mainjack';

export type Pointer = { x: number; y: number; type: string; id: number };

export type LayoutCtx = {
  vw: number;
  vh: number;
  /** narrow single column layout */
  phone: boolean;
  /** page rect of the section, and of its toy area */
  sec: Rect;
  toy: Rect;
  /** where the line comes in from the chapter above (page px), and where it must leave at the bottom */
  from: Pt;
  to: Pt;
  rect: (sel: string) => Rect;
};

export interface Chapter {
  id: string;
  el: HTMLElement;
  paper: string;
  /** path the jack rides, page px */
  line: Poly;
  /** page y range of the focus line over which the jack travels this chapter's line */
  a: number;
  b: number;
  /** x of the line where it leaves the section, as a share of the width */
  exit: (phone: boolean) => number;
  layout(c: LayoutCtx): void;
  /** advance; return true while something is still moving */
  update(dt: number, d: Director): boolean;
  draw(s: Stage, d: Director): void;
  /** optional hooks */
  init?(d: Director): void;
  enter?(d: Director): void;
  leave?(d: Director): void;
  pass?(d: Director, t: number): void; // jack progress through this chapter
  bob?(t: number): number; // extra lift for the jack, px
}

export type { Rect };

export class Director {
  stage: Stage;
  jack: Jack;
  chapters: Chapter[] = [];
  vw = 0;
  vh = 0;
  docH = 0;
  scroll = 0;
  now = 0;
  calm = false; // prefers-reduced-motion
  phone = false;
  /** where the body starts, in page px */
  ox = 0;
  oy = 0;
  pointer: Pt = { x: -1e4, y: -1e4 };
  private last = 0;
  private raf = 0;
  private hold = 0; // seconds to keep running
  private timers = new Set<number>();
  private run = 0;
  private vis = new Set<Chapter>();
  ready = false;
  /** every chapter has been laid out at least once */
  private laid = false;
  /** which toys have been played with (tests read this; nothing is stored) */
  done = new Set<string>();
  /** seconds (wall clock) of the last thing the visitor did; ambient motion winds down after a while without one */
  lastInput = performance.now() / 1000;
  slow = 0;
  frames = 0;

  constructor(canvas: HTMLCanvasElement, jackEl: HTMLElement) {
    this.stage = new Stage(canvas);
    this.stage.onRestore = () => this.wake(0.2);
    this.jack = new Jack(this, jackEl);
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.calm = mq.matches;
    mq.addEventListener('change', () => {
      this.calm = mq.matches;
      void this.relayout();
    });
    const touched = () => (this.lastInput = performance.now() / 1000);
    for (const ev of ['scroll', 'pointermove', 'pointerdown', 'keydown']) addEventListener(ev, touched, { passive: true });
    addEventListener('scroll', () => this.wake(), { passive: true });
    addEventListener(
      'pointermove',
      (e) => {
        this.pointer.x = e.pageX;
        this.pointer.y = e.pageY;
        if (e.pointerType === 'mouse') this.wake(0);
      },
      { passive: true },
    );
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.wake(0.1);
    });
    let lastW = 0;
    let lastH = 0;
    const ro = new ResizeObserver(() => {
      const w = document.documentElement.clientWidth;
      const h = document.documentElement.scrollHeight;
      if (w === lastW && Math.abs(h - lastH) < 1) return;
      const first = !lastW;
      lastW = w;
      lastH = h;
      if (!first) void this.relayout();
    });
    ro.observe(document.body);
    addEventListener('orientationchange', () => setTimeout(() => void this.relayout(), 250));
    addEventListener('resize', () => {
      // ignore the phone address bar, react to real changes
      if (document.documentElement.clientWidth !== this.vw || Math.abs(innerHeight - this.vh) > 140) void this.relayout();
    });
  }

  add(...c: Chapter[]) {
    this.chapters.push(...c);
  }

  async start() {
    const gap = () => new Promise<void>((r) => setTimeout(r, 0));
    for (const c of this.chapters) {
      c.init?.(this);
      await gap();
    }
    this.ready = true;
    const fontsIn = document.fonts?.status === 'loaded';
    await this.relayout(true);
    this.jack.place();
    for (const c of this.chapters) c.update(0.001, this);
    this.jack.draw();
    document.documentElement.classList.add('on');
    if (!fontsIn) document.fonts?.ready.then(() => void this.relayout());
    await this.stage.ready;
    this.wake(0.4);
  }

  /** keep the loop alive for at least s more seconds */
  wake(s = 0.05) {
    this.hold = Math.max(this.hold, s);
    if (!this.raf && this.ready) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  /** a timer that wakes the loop; cancelled on relayout by the caller if needed */
  after(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
      this.wake(0.05);
    }, ms);
    this.timers.add(id);
    return id;
  }

  private rectOf(el: Element): Rect {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  }

  /** measure the page and lay every chapter out; slow = let the page breathe between chapters */
  async relayout(slow = false) {
    if (!this.ready) return;
    const run = ++this.run;
    this.vw = document.documentElement.clientWidth;
    this.vh = innerHeight;
    this.phone = this.vw < 820;
    this.scroll = scrollY;
    this.docH = document.documentElement.scrollHeight;
    const br = document.body.getBoundingClientRect();
    this.ox = br.left + scrollX;
    this.oy = br.top + scrollY;
    this.stage.oy = this.oy;
    this.stage.resize(this.vw, this.vh, this.docH);
    let from: Pt = { x: 0, y: 0 };
    for (const c of this.chapters) {
      if (slow) {
        await new Promise<void>((r) => setTimeout(r, 0));
        if (run !== this.run) return;
      }
      const sec = this.rectOf(c.el);
      const toyEl = c.el.querySelector('.toy') || c.el;
      const to = { x: c.exit(this.phone) * this.vw, y: sec.y + sec.h };
      c.layout({
        vw: this.vw,
        vh: this.vh,
        phone: this.phone,
        sec,
        toy: this.rectOf(toyEl),
        from,
        to,
        rect: (sel) => this.rectOf(c.el.querySelector(sel) || c.el),
      });
      from = c.line.n > 1 ? c.line.last : to;
    }
    const hero = this.chapters[0] as Chapter & { seat?: { x: number; y: number; r: number } };
    if (hero?.seat) this.jack.seat = hero.seat;
    this.jack.relayout();
    this.laid = true;
    this.wake(0.4);
  }

  /** index of the chapter under the focus line, and progress along its line */
  locate(scroll: number) {
    const f = scroll + this.vh * 0.56;
    for (let i = 0; i < this.chapters.length; i++) {
      const c = this.chapters[i];
      if (f < c.b || i === this.chapters.length - 1) return { i, t: clamp((f - c.a) / Math.max(1, c.b - c.a)) };
    }
    return { i: 0, t: 0 };
  }

  private tick = (ts: number) => {
    // a scroll or a resize can wake the loop while the first layout is still pausing between chapters; until every
    // chapter has its line there is nothing for the jack to sit on, so wait (relayout wakes the loop when it is done)
    if (!this.laid) {
      this.raf = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.last) / 1000));
    this.last = ts;
    this.now += dt;
    this.frames++;
    // if frames keep slipping, drop resolution once rather than stutter
    if (dt > 0.028) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 24 && this.stage.dpr > 1.25) {
      this.stage.maxDpr = 1.25;
      this.slow = 0;
      this.stage.resize(this.vw, this.vh, this.docH);
    }
    this.scroll = scrollY;
    let busy = false;
    const y0 = this.scroll;
    const y1 = this.scroll + this.vh;
    const seen: Chapter[] = [];
    for (const c of this.chapters) {
      const r = c.el.offsetTop + this.oy;
      const on = r < y1 && r + c.el.offsetHeight > y0;
      if (on) {
        seen.push(c);
        if (!this.vis.has(c)) {
          this.vis.add(c);
          c.enter?.(this);
        }
        if (c.update(dt, this)) busy = true;
      } else if (this.vis.has(c)) {
        this.vis.delete(c);
        c.leave?.(this);
      }
    }
    if (this.jack.update(dt)) busy = true;
    if (!this.stage.lost) {
      this.stage.begin(this.scroll);
      for (const c of this.chapters) {
        const r = c.el.offsetTop + this.oy;
        if (!this.stage.sees(r - 40, r + c.el.offsetHeight + 40)) continue;
        this.stage.paper = hexLin(c.paper);
        this.stage.clip(r - 48, r + c.el.offsetHeight + 48);
        c.draw(this.stage, this);
      }
      this.stage.clip();
      this.jack.draw();
    }
    this.hold -= dt;
    if ((busy || this.hold > 0) && document.visibilityState !== 'hidden') this.raf = requestAnimationFrame(this.tick);
    else this.raf = 0;
  };
}
