import { describe, expect, it } from 'vitest';
import { initialLight, lightPosition } from './light';

describe('gilded light', () => {
  it('starts out, so the approved artwork is untouched', () => {
    expect(initialLight().lightStrength).toBe(0);
  });

  it('maps the pointer onto the artwork with y pointing up, as the shader expects', () => {
    const box = { left: 100, top: 50, width: 400, height: 200 };
    expect(lightPosition({ clientX: 100, clientY: 250 }, box)).toEqual({ lightX: 0, lightY: 0 });
    expect(lightPosition({ clientX: 500, clientY: 50 }, box)).toEqual({ lightX: 1, lightY: 1 });
    expect(lightPosition({ clientX: 200, clientY: 100 }, box)).toEqual({
      lightX: 0.25,
      lightY: 0.75,
    });
  });
});
