import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import markSvg from './assets/wordmark-letters.svg?raw';
import { Wordmark } from './Wordmark';

describe('007 Wordmark', () => {
  it('draws the whole HAUNGO.net wordmark as one shape', () => {
    render(<Wordmark sheenRef={{ current: null }} />);
    const mark = screen.getByRole('img', { name: 'The Legend of HaunGo.net' });
    const shapes = mark.querySelectorAll('path');
    const letters = [...markSvg.matchAll(/data-letter="[^"]+" d="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(letters).toHaveLength(10);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]).toHaveAttribute('d', letters.join(' '));
  });
});
