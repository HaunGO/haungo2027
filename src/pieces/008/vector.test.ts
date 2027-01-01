import { describe, expect, it } from 'vitest';
import { VECTOR_NOTCH, VECTOR_TIP, vectorForks, vectorPath } from './vector';

const at = ({ x, y }: { x: number; y: number }) => `${x.toFixed(1)} ${y.toFixed(1)}`;

describe('vectorPath', () => {
  it('draws one closed path through the tip and the notch', () => {
    const path = vectorPath();
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path).toContain(at(VECTOR_TIP));
    expect(path).toContain(at(VECTOR_NOTCH));
  });

  it('applies a warp to every point', () => {
    const path = vectorPath(() => ({ x: 1, y: 2 }));
    expect(path.replace(/[MCLZ]|1\.0 2\.0|\s/g, '')).toBe('');
  });

  it('splits the tongue into two closed forks', () => {
    const forks = vectorForks();
    expect(forks.back.startsWith('M')).toBe(true);
    expect(forks.front.startsWith('M')).toBe(true);
    expect(forks.back.endsWith('Z')).toBe(true);
    expect(forks.front.endsWith('Z')).toBe(true);
    expect(forks.back).toContain(at(VECTOR_TIP));
    expect(forks.front).toContain(at(VECTOR_TIP));
    expect(forks.back).toContain(at(VECTOR_NOTCH));
    expect(forks.front).toContain(at(VECTOR_NOTCH));
  });
});
