import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import markSvg from './assets/lockup-letters.svg?raw';
import { Lockup } from './Lockup';

describe('007 Lockup', () => {
  it('draws the whole HAUNGO.net lockup as one shape', () => {
    render(<Lockup sheenRef={{ current: null }} />);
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
