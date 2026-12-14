/** Shared easing and timing for Origin letter motion. */
export const ORIGIN_EASE = {
  elasticSettle: 'elastic.out(1, 0.62)',
  dragFollow: 'power3.out',
} as const;

export const ORIGIN_DURATION = {
  assemblyLetter: 1.35,
  assemblyStagger: 0.075,
  snapBack: 0.85,
  neighborFollow: 0.35,
  fusionFade: 0.38,
} as const;
