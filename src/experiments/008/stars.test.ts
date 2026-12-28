import { describe, expect, it } from 'vitest';
import { DISC } from './geometry';
import {
  BACK_DISC_STARS,
  DISC_STARS,
  FRONT_DISC_STARS,
  insideDisc,
  SKY_STARS,
  starsNear,
} from './stars';

describe('stars', () => {
  it('finds the star under the pointer', () => {
    const star = DISC_STARS[0];
    if (!star) throw new Error('Expected a star');
    expect(starsNear(DISC_STARS, star.x, star.y, 4).map((near) => near.id)).toContain(star.id);
  });

  it('finds nothing where no star is near', () => {
    expect(starsNear(DISC_STARS, DISC.cx, DISC.cy, 4)).toEqual([]);
  });

  it('keeps every disc star inside the disc', () => {
    expect(DISC_STARS.filter((star) => !insideDisc(star))).toEqual([]);
  });

  it('gives every star its own id', () => {
    const ids = [...DISC_STARS, ...SKY_STARS].map((star) => star.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('splits disc stars into back and front layers', () => {
    expect([...BACK_DISC_STARS, ...FRONT_DISC_STARS].map((star) => star.id).sort()).toEqual(
      DISC_STARS.map((star) => star.id).sort(),
    );
    expect(FRONT_DISC_STARS.length).toBeGreaterThan(0);
  });
});
