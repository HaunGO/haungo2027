/** Ten glyphs in the Georgia HAUNGO.net wordmark, in reading order. */
export const LETTER_ORDER = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'] as const;

export type LetterId = (typeof LETTER_ORDER)[number];
