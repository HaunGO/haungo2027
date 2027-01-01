import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Wordmark } from './Wordmark';
import { LETTER_ORDER } from './letterOrder';
import lettersSvg from './assets/wordmark-letters.svg?raw';
import wordmarkSvg from './assets/wordmark.svg?raw';

describe('_template wordmark kit', () => {
  it('ships the whole wordmark and one path per letter', () => {
    expect(wordmarkSvg).toContain('aria-label="HaunGo.net"');
    expect(wordmarkSvg).toContain('id="wordmark-silhouette"');
    expect(lettersSvg).not.toMatch(/origin/i);
    expect([...lettersSvg.matchAll(/data-letter="([^"]+)"/g)].map((match) => match[1])).toEqual([
      ...LETTER_ORDER,
    ]);
  });

  it('mounts the letter paths and settles under reduced motion', async () => {
    render(<Wordmark reducedMotion />);
    const mark = screen.getByRole('img', { name: 'HaunGo.net' });
    await waitFor(() => {
      expect(mark).toHaveAttribute('data-settled', 'true');
    });
    expect(mark.querySelectorAll('.letter[data-letter]')).toHaveLength(LETTER_ORDER.length);
    expect(mark.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
