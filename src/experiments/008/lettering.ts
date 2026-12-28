interface Glyph {
  readonly advance: number;
  readonly d: string;
}

/** A stem with the flared, bracketed feet of the insignia lettering. */
function stem(left: number, right: number, flare = 10, rise = 15): string {
  const k = flare * 0.32;
  return [
    `M${left - flare} 0H${right + flare}`,
    `C${right + k} ${rise * 0.3} ${right} ${rise * 0.5} ${right} ${rise}`,
    `V${100 - rise}`,
    `C${right} ${100 - rise * 0.5} ${right + k} ${100 - rise * 0.3} ${right + flare} 100`,
    `H${left - flare}`,
    `C${left - k} ${100 - rise * 0.3} ${left} ${100 - rise * 0.5} ${left} ${100 - rise}`,
    `V${rise}`,
    `C${left} ${rise * 0.5} ${left - k} ${rise * 0.3} ${left - flare} 0Z`,
  ].join('');
}

/** Heavy flared caps on a 100-unit cap height, drawn for this insignia. */
const GLYPHS: Record<string, Glyph> = {
  H: {
    advance: 116,
    d: `${stem(10, 44)}${stem(72, 106)}M40 42H76V56H40Z`,
  },
  A: {
    advance: 118,
    d:
      'M31 0H84L110 83C112 90 116 96 121 100H71C77 95 79 90 77 83L73 71H37L33 82C31 90 33 95 40 100H-3C4 95 8 90 11 82L35 12C35 7 33 3 31 0Z' +
      'M41 58H69L53 15Z',
  },
  U: {
    advance: 112,
    d: 'M0 0H54C47 4 44 9 44 15V65C44 81 51 90 64 90C76 90 82 81 82 66V15C82 9 79 4 72 0H112C105 4 102 9 102 15V65C102 88 84 102 57 102C28 102 10 88 10 65V15C10 9 7 4 0 0Z',
  },
  N: {
    advance: 114,
    d: 'M0 0H49L86 64V15C86 9 83 4 76 0H114C107 4 104 9 104 15V85C104 91 107 96 114 100H71L29 31V85C29 91 32 96 39 100H0C7 96 10 91 10 85V15C10 9 7 4 0 0Z',
  },
  G: {
    advance: 106,
    d: 'M93 0V31C87 18 77 11 64 11C47 11 38 27 38 50C38 74 47 90 63 90C67 90 70 89 71 88V67C71 61 67 58 58 56V54H106C101 57 99 61 99 67V87C89 97 74 102 58 102C26 102 3 81 3 51C3 20 27 -2 59 -2C71 -2 80 1 86 4Z',
  },
  O: {
    advance: 110,
    d:
      'M55 -2C88 -2 108 20 108 50C108 80 88 102 55 102C22 102 2 80 2 50C2 20 22 -2 55 -2Z' +
      'M55 10C42 10 37 26 37 50C37 74 42 90 55 90C68 90 73 74 73 50C73 26 68 10 55 10Z',
  },
  '.': {
    advance: 32,
    d: 'M16 75C23.5 75 29 80.5 29 88C29 95.5 23.5 101 16 101C8.5 101 3 95.5 3 88C3 80.5 8.5 75 16 75Z',
  },
  E: {
    advance: 94,
    d: 'M0 0H86V27C80 17 73 13 62 13H44V43H57C63 43 67 40 70 33V66C67 59 63 56 57 56H44V87H62C75 87 83 82 90 71L87 100H0C7 96 10 91 10 85V15C10 9 7 4 0 0Z',
  },
  T: {
    advance: 100,
    d: 'M0 0H100V29C94 18 87 13 76 13H67V85C67 91 70 96 78 100H22C30 96 33 91 33 85V13H24C13 13 6 18 0 29Z',
  },
};

const KERN: Record<string, number> = {
  HA: -6,
  AU: -8,
  UN: -2,
  NG: 0,
  GO: -2,
  'O.': 0,
  '.N': 0,
  NE: -4,
  ET: -4,
};

export interface PlacedGlyph {
  readonly key: string;
  readonly x: number;
  readonly d: string;
}

export function setWord(text: string, tracking = 1): { glyphs: PlacedGlyph[]; width: number } {
  const glyphs: PlacedGlyph[] = [];
  let x = 0;
  const chars = Array.from(text);
  chars.forEach((char, index) => {
    const glyph = GLYPHS[char];
    if (!glyph) throw new Error(`Missing glyph ${char}`);
    glyphs.push({ key: `${char}${index}`, x, d: glyph.d });
    const next = chars[index + 1];
    x += glyph.advance + (next ? tracking + (KERN[char + next] ?? 0) : 0);
  });
  return { glyphs, width: x };
}
