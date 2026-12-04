// The one control that floats: sound, off until asked for.

import { sound } from '../engine/audio';

export function soundToggle() {
  const root = document.documentElement;
  const btn = document.querySelector<HTMLButtonElement>('.snd')!;
  const set = (v: boolean) => {
    sound.set(v);
    btn.setAttribute('aria-pressed', String(v));
    root.classList.toggle('sound', v);
  };
  btn.addEventListener('click', () => set(!sound.on));
  document.querySelectorAll<HTMLButtonElement>('[data-sound-on]').forEach((b) =>
    b.addEventListener('click', () => {
      set(true);
      btn.focus({ preventScroll: true });
    }),
  );
  const going = () => {
    if (scrollY > innerHeight * 0.22) root.classList.add('going');
  };
  addEventListener('scroll', going, { passive: true });
  going();
}
