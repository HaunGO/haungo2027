import { describe, expect, it } from 'vitest';
import { tonguePath } from './tongue';

describe('tonguePath', () => {
  it('draws one closed filled tongue', () => {
    const path = tonguePath(0);
    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });

  it('changes shape as the tongue waves', () => {
    expect(tonguePath(0)).not.toBe(tonguePath(2.4));
  });
});
