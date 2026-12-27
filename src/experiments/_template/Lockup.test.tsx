import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Lockup } from './Lockup';
import { LETTER_ORDER } from './letterOrder';
import lettersSvg from './assets/lockup-letters.svg?raw';
import wordmarkSvg from './assets/lockup.svg?raw';

describe('_template lockup kit', () => {
  it('ships the whole wordmark and one path per letter', () => {
    expect(wordmarkSvg).toContain('aria-label="HaunGo.net"');
    expect(wordmarkSvg).toContain('id="lockup-silhouette"');
    expect(lettersSvg).not.toMatch(/origin/i);
    expect([...lettersSvg.matchAll(/data-letter="([^"]+)"/g)].map((match) => match[1])).toEqual([
      ...LETTER_ORDER,
    ]);
  });

  it('mounts the letter paths and settles under reduced motion', async () => {
    render(<Lockup reducedMotion />);
    const mark = screen.getByRole('img', { name: 'HaunGo.net' });
    await waitFor(() => {
      expect(mark).toHaveAttribute('data-settled', 'true');
    });
    expect(mark.querySelectorAll('.letter[data-letter]')).toHaveLength(LETTER_ORDER.length);
    expect(mark.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
