import { useId } from 'react';
import styles from './experiment.module.css';
import { GOLD } from './Lockup';

type Point = readonly [number, number];

const FACETS = ['#f3cf7c', GOLD, '#c9953c'] as const;

/** The three broken shards, traced from the original emblem on a 262 × 193 grid. */
const SHARDS: readonly {
  id: string;
  center: Point;
  corners: readonly Point[];
  facets: readonly (0 | 1 | 2)[];
}[] = [
  {
    id: 'top',
    center: [121, 90],
    corners: [
      [123, 11],
      [157, 108],
      [100, 146],
      [80, 117],
    ],
    facets: [0, 2, 1, 0],
  },
  {
    id: 'left',
    center: [59, 153],
    corners: [
      [56, 129],
      [89, 156],
      [83, 169],
      [11, 186],
    ],
    facets: [0, 1, 2, 0],
  },
  {
    id: 'right',
    center: [187, 153],
    corners: [
      [195, 116],
      [254, 190],
      [104, 177],
      [140, 143],
    ],
    facets: [1, 2, 0, 0],
  },
];

const points = (list: readonly Point[]) =>
  list.map(([x, y]) => `${String(x)},${String(y)}`).join(' ');

/** Three gold crystal shards with the same sheen as the lockup. */
export function Crystals() {
  const id = `crystal-${useId().replace(/[^\w-]/g, '')}`;

  return SHARDS.map((shard) => {
    const glossId = `${id}-${shard.id}`;
    return (
      <svg
        key={shard.id}
        className={styles.crystal}
        viewBox="0 0 262 193"
        data-crystal={shard.id}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={glossId}
            gradientUnits="userSpaceOnUse"
            x1="20"
            y1="0"
            x2="220"
            y2="200"
          >
            <stop offset="0" stopColor="#9a6418" stopOpacity="0.2" />
            <stop offset="0.2" stopColor="#fff4d6" stopOpacity="0" />
            <stop offset="0.34" stopColor="#fff8e2" stopOpacity="0.65" />
            <stop offset="0.5" stopColor="#fff4d6" stopOpacity="0" />
            <stop offset="0.72" stopColor="#9a6418" stopOpacity="0.25" />
            <stop offset="0.9" stopColor="#fff8e2" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        {shard.corners.map((corner, index) => {
          const next = shard.corners[(index + 1) % shard.corners.length] ?? corner;
          const fill = FACETS[shard.facets[index] ?? 1];
          return (
            <polygon
              key={index}
              points={points([shard.center, corner, next])}
              fill={fill}
              stroke={fill}
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          );
        })}
        <polygon points={points(shard.corners)} fill={`url(#${glossId})`} />
      </svg>
    );
  });
}
