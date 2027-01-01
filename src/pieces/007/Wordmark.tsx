import { useId, type Ref } from 'react';
import markSvg from './assets/wordmark-letters.svg?raw';
import styles from './piece.module.css';

/** One path for the whole HAUNGO.net wordmark, so the overlapping letters render without seams. */
const WORDMARK_PATH = Array.from(
  markSvg.matchAll(/data-letter="[^"]+" d="([^"]+)"/g),
  ([, d = '']) => d,
).join(' ');

/** Champagne gold, matched to the tiles. */
export const GOLD = '#e6b95c';
const LIGHT = '#fff4d6';
const SHADE = '#9a6418';

/** The moving band of light, in the wordmark's 435 × 183 units. */
export const SHEEN = { band: 150, from: -90, to: 600, slant: -18 } as const;

export function sheenTransform(x: number) {
  return `translate(${x.toFixed(2)} 0) skewX(${String(SHEEN.slant)}) translate(${String(-SHEEN.band / 2)} 0)`;
}

/** The Georgia HAUNGO.net wordmark as one solid gold shape with a sheen. */
export function Wordmark({ sheenRef }: { sheenRef: Ref<SVGLinearGradientElement> }) {
  const id = `legend-${useId().replace(/[^\w-]/g, '')}`;
  const shapeId = `${id}-shape`;
  const legendId = `${id}-legend`;
  const legendGoldId = `${id}-legend-gold`;
  const glossId = `${id}-gloss`;
  const sheenId = `${id}-sheen`;

  return (
    <svg
      className={styles.title}
      viewBox="0 0 435 183"
      role="img"
      aria-label="The Legend of HaunGo.net"
    >
      <defs>
        <path id={shapeId} d={WORDMARK_PATH} />
        <text
          id={legendId}
          x="0"
          y="-10"
          textAnchor="start"
          fontFamily="Georgia, 'Times New Roman', Times, serif"
          fontWeight="700"
          fontSize="28"
          letterSpacing="1.2"
        >
          THE LEGEND OF
        </text>
        <linearGradient
          id={glossId}
          gradientUnits="userSpaceOnUse"
          x1="40"
          y1="0"
          x2="300"
          y2="260"
        >
          <stop offset="0" stopColor={SHADE} stopOpacity="0.25" />
          <stop offset="0.18" stopColor={LIGHT} stopOpacity="0" />
          <stop offset="0.3" stopColor="#fff8e2" stopOpacity="0.7" />
          <stop offset="0.42" stopColor={LIGHT} stopOpacity="0" />
          <stop offset="0.62" stopColor={SHADE} stopOpacity="0.3" />
          <stop offset="0.78" stopColor={LIGHT} stopOpacity="0" />
          <stop offset="0.88" stopColor="#fff8e2" stopOpacity="0.55" />
          <stop offset="1" stopColor={LIGHT} stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={legendGoldId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="-30"
          x2="0"
          y2="-10"
        >
          <stop offset="0" stopColor="#fbe3a0" />
          <stop offset="0.55" stopColor="#f0c86e" />
          <stop offset="1" stopColor="#e2b055" />
        </linearGradient>
        <linearGradient
          ref={sheenRef}
          id={sheenId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2={SHEEN.band}
          y2="0"
          gradientTransform={sheenTransform(SHEEN.from)}
        >
          <stop offset="0" stopColor={LIGHT} stopOpacity="0" />
          <stop offset="0.5" stopColor="#fffbea" stopOpacity="0.85" />
          <stop offset="1" stopColor={LIGHT} stopOpacity="0" />
        </linearGradient>
      </defs>
      <use href={`#${shapeId}`} fill={GOLD} />
      <use href={`#${shapeId}`} fill={`url(#${glossId})`} />
      <use href={`#${shapeId}`} fill={`url(#${sheenId})`} />
      <use href={`#${legendId}`} fill={`url(#${legendGoldId})`} />
      <use href={`#${legendId}`} fill={`url(#${sheenId})`} />
    </svg>
  );
}
