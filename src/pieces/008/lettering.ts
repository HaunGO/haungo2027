import wordmarkSvg from './assets/wordmark-letters.svg?raw';
import { DISC } from './geometry';

/** The established HAUNGO / .net wordmark, drawn on a 435 × 183 grid. */
const GRID = { width: 435, height: 183 } as const;

export const WORDMARK_LETTERS = Array.from(
  wordmarkSvg.matchAll(/data-letter="([^"]+)" d="([^"]+)"/g),
  ([, id = '', d = '']) => ({ id, d }),
);

/** One path for the whole wordmark, so the overlapping letters render without seams. */
export const WORDMARK_PATH = WORDMARK_LETTERS.map((letter) => letter.d).join(' ');

const WIDTH = 500;
export const WORDMARK_SCALE = WIDTH / GRID.width;
const X = DISC.cx - WIDTH / 2;
const Y = DISC.cy - (GRID.height * WORDMARK_SCALE) / 2;

export const WORDMARK_TRANSFORM = `translate(${X.toFixed(1)} ${Y.toFixed(1)}) scale(${WORDMARK_SCALE.toFixed(4)})`;
