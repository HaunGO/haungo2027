import lockupSvg from './assets/lockup-letters.svg?raw';
import { DISC } from './geometry';

/** The established HAUNGO / .net lockup, drawn on a 435 × 183 grid. */
const GRID = { width: 435, height: 183 } as const;

export const LOCKUP_LETTERS = Array.from(
  lockupSvg.matchAll(/data-letter="([^"]+)" d="([^"]+)"/g),
  ([, id = '', d = '']) => ({ id, d }),
);

/** One path for the whole lockup, so the overlapping letters render without seams. */
export const LOCKUP_PATH = LOCKUP_LETTERS.map((letter) => letter.d).join(' ');

const WIDTH = 540;
export const LOCKUP_SCALE = WIDTH / GRID.width;
const X = DISC.cx - WIDTH / 2;
const Y = DISC.cy - (GRID.height * LOCKUP_SCALE) / 2;

export const LOCKUP_TRANSFORM = `translate(${X.toFixed(1)} ${Y.toFixed(1)}) scale(${LOCKUP_SCALE.toFixed(4)})`;
