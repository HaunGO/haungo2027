/** Ten glyphs in the Georgia HAUNGO.net wordmark, in reading order. */
export const LETTER_ORDER = ['H', 'A', 'U', 'N', 'G', 'O', 'dot', 'n', 'e', 't'] as const;

export type LetterId = (typeof LETTER_ORDER)[number];

/** Spoken entrance: Haun, Go, the dot, then net. */
export const WORD_ORDER = [
  { id: 'haun', letters: ['H', 'A', 'U', 'N'] },
  { id: 'go', letters: ['G', 'O'] },
  { id: 'dot', letters: ['dot'] },
  { id: 'net', letters: ['n', 'e', 't'] },
] as const;

export type WordId = (typeof WORD_ORDER)[number]['id'];
