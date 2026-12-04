import type { Chapter, Director, LayoutCtx } from '../engine/director';
import { Poly, type Pt, type Rect } from '../engine/math';
import { cord, type RibbonMat, type Stage } from '../engine/stage';

/** Shared plumbing: the section, its toy area, and the line that runs through it. */
export abstract class Base implements Chapter {
  line = new Poly([0, 0, 1, 1]);
  a = 0;
  b = 1;
  el: HTMLElement;
  toy: HTMLElement;
  say: HTMLElement | null;
  sec: Rect = { x: 0, y: 0, w: 1, h: 1 };
  T: Rect = { x: 0, y: 0, w: 1, h: 1 };
  phone = false;
  vw = 0;
  vh = 0;
  d!: Director;
  constructor(
    public id: string,
    public paper: string,
  ) {
    this.el = document.getElementById(id)!;
    this.toy = this.el.querySelector('.toy') || this.el;
    this.say = this.el.querySelector('.say');
  }
  abstract exit: (phone: boolean) => number;
  init(d: Director) {
    this.d = d;
  }
  layout(c: LayoutCtx) {
    this.sec = c.sec;
    this.T = c.toy;
    this.phone = c.phone;
    this.vw = c.vw;
    this.vh = c.vh;
    this.place(c);
  }
  abstract place(c: LayoutCtx): void;
  abstract update(dt: number, d: Director): boolean;
  abstract draw(s: Stage, d: Director): void;

  get cord(): RibbonMat {
    return cord(this.vw);
  }
  /** where the jack is on this line as the section passes: from..to are page y values on the line */
  window(y0: number, y1: number) {
    this.a = y0;
    this.b = Math.max(y0 + 60, y1);
  }
  speak(t: string) {
    if (this.say && this.say.textContent !== t) this.say.textContent = t;
  }
  won() {
    this.d.done.add(this.id);
  }
  /** make a transparent, focusable grab handle that lives in the toy area */
  handle(label: string, cls = 'grab') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    (this.toy.querySelector('.handles') || this.toy).append(b);
    return b;
  }
  /** put an absolutely positioned element at a page point */
  at(el: HTMLElement, x: number, y: number, extra = '') {
    el.style.transform = `translate3d(${(x - this.T.x).toFixed(1)}px,${(y - this.T.y).toFixed(1)}px,0)${extra}`;
  }
  /** change the words a toy shows, in place */
  swap(box: HTMLElement, next: HTMLElement) {
    const old = box.lastElementChild as HTMLElement | null;
    if (old) {
      for (const o of [...box.children].slice(0, -1)) o.remove();
      if (this.d.calm) old.remove();
      else {
        old.setAttribute('aria-hidden', 'true');
        old.inert = true;
        Object.assign(old.style, { position: 'absolute', left: '0', top: '0', width: '100%' });
        old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => old.remove();
      }
    }
    box.append(next);
    if (!this.d.calm) next.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: old ? 110 : 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }
}

/** drag helper */
export function drag(
  el: HTMLElement,
  h: {
    start?: (p: Pt, e: PointerEvent) => void;
    move: (p: Pt, e: PointerEvent) => void;
    end?: (p: Pt, e: PointerEvent) => void;
  },
) {
  let on = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    on = true;
    el.setPointerCapture(e.pointerId);
    el.classList.add('held');
    h.start?.({ x: e.pageX, y: e.pageY }, e);
  });
  el.addEventListener('pointermove', (e) => {
    if (on) h.move({ x: e.pageX, y: e.pageY }, e);
  });
  const up = (e: PointerEvent) => {
    if (!on) return;
    on = false;
    el.classList.remove('held');
    h.end?.({ x: e.pageX, y: e.pageY }, e);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
