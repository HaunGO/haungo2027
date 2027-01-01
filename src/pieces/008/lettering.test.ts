import { describe, expect, it } from 'vitest';
import { WORDMARK_LETTERS } from './lettering';

describe('WORDMARK_LETTERS', () => {
  it('reads every letter of the HAUNGO.net wordmark', () => {
    expect(WORDMARK_LETTERS.map((letter) => letter.id)).toEqual([
      'H',
      'A',
      'U',
      'N',
      'G',
      'O',
      'dot',
      'n',
      'e',
      't',
    ]);
  });
});
