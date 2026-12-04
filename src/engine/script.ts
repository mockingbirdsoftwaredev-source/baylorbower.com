// One-stroke script, drawn for this site. Units: baseline 0, x-height -100, ascender -262, descender +130 (y down).
// Every glyph starts where the last one ended, so a word is a single unbroken piece of string.

import { fair, relax, resample } from './math';

type Seg = [number, number, number, number, number, number];
type Glyph = { adv: number; d: Seg[] };

const G: Record<string, Glyph> = {
  B: {
    adv: 226,
    d: [
      [4, -196, 44, -266, 82, -262],
      [112, -258, 88, -166, 76, -108],
      [66, -58, 52, -2, 22, 0],
      [-14, 2, -8, -48, 28, -98],
      [64, -152, 82, -236, 140, -258],
      [192, -276, 220, -232, 198, -192],
      [182, -164, 152, -152, 128, -142],
      [112, -134, 126, -124, 148, -132],
      [196, -146, 218, -104, 204, -58],
      [190, -14, 142, 6, 104, 2],
      [78, -2, 72, -30, 98, -40],
      [134, -54, 178, -18, 226, -34],
    ],
  },
  a: {
    adv: 160,
    d: [
      [0, -70, 24, -108, 66, -108],
      [102, -108, 122, -86, 122, -56],
      [122, -20, 98, 2, 66, 2],
      [34, 2, 15, -20, 15, -50],
      [15, -78, 36, -95, 66, -95],
      [92, -95, 112, -96, 118, -84],
      [124, -60, 114, -4, 136, 0],
      [148, 2, 156, -16, 160, -36],
    ],
  },
  y: {
    adv: 146,
    d: [
      [10, -72, 18, -100, 34, -98],
      [52, -94, 24, -34, 44, -8],
      [66, 16, 100, -36, 112, -90],
      [116, -106, 122, -98, 118, -80],
      [106, -30, 98, 40, 80, 98],
      [64, 142, 20, 140, 22, 104],
      [26, 64, 100, 22, 146, -38],
    ],
  },
  l: {
    adv: 92,
    d: [
      [44, -92, 96, -184, 86, -238],
      [80, -270, 52, -262, 44, -224],
      [34, -172, 26, -60, 38, -18],
      [46, 10, 78, -4, 92, -36],
    ],
  },
  o: {
    adv: 154,
    d: [
      [0, -70, 26, -108, 68, -108],
      [104, -108, 124, -84, 124, -54],
      [124, -20, 100, 2, 68, 2],
      [34, 2, 15, -20, 15, -50],
      [15, -80, 34, -96, 62, -94],
      [94, -92, 100, -60, 154, -88],
    ],
  },
  r: {
    adv: 118,
    d: [
      [10, -94, 18, -112, 26, -122],
      [35, -132, 42, -118, 40, -106],
      [38, -92, 64, -92, 82, -100],
      [100, -106, 90, -74, 88, -46],
      [86, -12, 92, 2, 103, 0],
      [111, -2, 115, -16, 118, -30],
    ],
  },
  w: {
    adv: 176,
    d: [
      [8, -92, 14, -100, 24, -98],
      [38, -94, 2, -6, 44, -2],
      [74, 0, 88, -44, 96, -88],
      [100, -104, 106, -96, 102, -80],
      [92, -36, 92, -4, 118, -2],
      [154, 0, 170, -58, 152, -92],
      [144, -104, 138, -86, 152, -78],
      [160, -74, 168, -76, 176, -80],
    ],
  },
  e: {
    adv: 118,
    d: [
      [34, -68, 96, -54, 92, -84],
      [88, -108, 56, -102, 38, -78],
      [12, -42, 26, 0, 62, 0],
      [92, 0, 108, -32, 118, -66],
    ],
  },
};

function bez(out: number[], x0: number, y0: number, s: Seg, ox: number, k: number, oy: number) {
  const n = 22;
  const [x1, y1, x2, y2, x3, y3] = s;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
    const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
    out.push(ox + x * k, oy + y * k);
  }
}

export const wordWidth = (w: string) => [...w].reduce((s, c) => s + G[c].adv, 0);

/** Points for one word. (x,y) is the left end of the baseline, k is px per unit. */
export function word(txt: string, x: number, y: number, k: number): number[] {
  const out: number[] = [];
  let cx = 0;
  let cy = -120;
  let ox = x;
  let first = true;
  for (const ch of txt) {
    const g = G[ch];
    if (first) {
      out.push(ox, y + cy * k);
      first = false;
    }
    for (const s of g.d) {
      bez(out, cx, cy, s, ox, k, y);
      cx = s[4];
      cy = s[5];
    }
    ox += g.adv * k;
    cx -= g.adv;
  }
  return out;
}

/** Even sampling plus a touch of string stiffness. */
export function strung(pts: number[], step: number, k: number, minR = 9) {
  const a = resample(pts, 3 * Math.max(0.4, k));
  const b = relax(fair(a, 14, 0.9), minR);
  return resample(b, step);
}
