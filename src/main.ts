import { Director } from './engine/director';
import { Hero } from './chapters/hero';
import { Ranch } from './chapters/ranch';
import { Made } from './chapters/made';
import { Startups } from './chapters/startups';
import { Cooking } from './chapters/cooking';
import { Mockingbird } from './chapters/mockingbird';
import { Contact } from './chapters/contact';
import { soundToggle } from './ui/sound';

function boot() {
  const root = document.documentElement;
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const jackEl = document.getElementById('jack')!;
  let d: Director | null = null;
  try {
    d = new Director(canvas, jackEl);
  } catch {
    root.classList.add('no-gl');
  }
  if (!d) return;
  // the cord alternates sides from chapter to chapter, so this order also keeps every hand-over where it was designed
  d.add(new Hero(), new Ranch(), new Made(), new Startups(), new Cooking(), new Mockingbird(), new Contact());
  soundToggle();
  (window as unknown as { __d: Director }).__d = d;
  void d
    .start()
    .then(async () => {
      const t0 = performance.now();
      await d!.jack.whenReady.catch(() => {});
      if (scrollY < 40) d!.jack.drop(Math.max(0.15, 1.25 - (performance.now() - t0) / 1000));
    })
    .catch(() => root.classList.add('no-gl'));
}

/** run once the first words have painted, so nothing here can hold them up */
function afterPaint(fn: () => void) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    setTimeout(fn, 0);
  };
  try {
    new PerformanceObserver((l) => {
      if (l.getEntriesByName('first-contentful-paint').length) go();
    }).observe({ type: 'paint', buffered: true });
  } catch {
    requestAnimationFrame(() => requestAnimationFrame(go));
  }
  setTimeout(go, 1500);
}
afterPaint(boot);
