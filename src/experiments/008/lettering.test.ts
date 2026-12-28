import { describe, expect, it } from 'vitest';
import { LOCKUP_LETTERS } from './lettering';

describe('LOCKUP_LETTERS', () => {
  it('reads every letter of the HAUNGO.net lockup', () => {
    expect(LOCKUP_LETTERS.map((letter) => letter.id)).toEqual([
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
