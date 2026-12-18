import { describe, expect, it } from 'vitest';
import { contrastRatio, hexContrast, parseHexColor } from './contrast';

describe('parseHexColor', () => {
  it('reads short and long hex', () => {
    expect(parseHexColor('#fff')).toEqual([255, 255, 255]);
    expect(parseHexColor('#0C0D0F')).toEqual([12, 13, 15]);
  });

  it.each(['red', '#ggg', '#12345', 'rgb(0 0 0)', ''])('rejects %j', (value) => {
    expect(parseHexColor(value)).toBeUndefined();
  });
});

describe('contrastRatio', () => {
  it('spans 1 to 21 regardless of order', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
    expect(contrastRatio([12, 13, 15], [12, 13, 15])).toBe(1);
  });

  it('confirms the shell palette meets AA', () => {
    expect(hexContrast('#e9e5dd', '#0c0d0f')).toBeCloseTo(15.47, 1);
    expect(hexContrast('#9a958c', '#0c0d0f')).toBeGreaterThan(4.5);
  });

  it('returns undefined for non-hex input', () => {
    expect(hexContrast('white', '#000')).toBeUndefined();
  });
});
