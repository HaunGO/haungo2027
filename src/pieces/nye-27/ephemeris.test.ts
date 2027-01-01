import { describe, expect, it } from 'vitest';
import { DAY, angleAt, ephemeris, signed, solveAngle, starPosition, stars } from './ephemeris.mjs';

const start = Date.UTC(2026, 11, 25);
const end = Date.UTC(2028, 0, 1) - 1;

describe('nye-27 ephemeris', () => {
  it('keeps planetary and luminary coordinates finite throughout the interval', () => {
    for (let t = start; t <= end; t += DAY) {
      const sky = ephemeris(t);
      expect(Object.keys(sky)).toHaveLength(7);
      for (const body of Object.values(sky)) {
        expect(body.lon).toBeGreaterThanOrEqual(0);
        expect(body.lon).toBeLessThan(360);
        expect(Number.isFinite(body.lat)).toBe(true);
        expect(Math.abs(body.lat)).toBeLessThanOrEqual(90);
        expect(Number.isFinite(body.distance)).toBe(true);
        expect(body.distance).toBeGreaterThan(0);
      }
      expect(sky.Moon.illuminated).toBeGreaterThanOrEqual(0);
      expect(sky.Moon.illuminated).toBeLessThanOrEqual(1);
      for (const star of stars) {
        const position = starPosition(star, t);
        expect(position.lon).toBeGreaterThanOrEqual(0);
        expect(position.lon).toBeLessThan(360);
        expect(Math.abs(position.lat)).toBeLessThanOrEqual(90);
      }
    }
  });

  it('places lunar principal phases within 12 minutes of USNO reference times', () => {
    for (const [angle, date] of [
      [0, '2027-01-07T20:24:00Z'],
      [90, '2027-01-15T20:34:00Z'],
      [180, '2027-01-22T12:17:00Z'],
    ] as const) {
      const ref = Date.parse(date);
      const t = solveAngle(ref, 'Phase', angle, ref);
      expect(Math.abs(t - ref)).toBeLessThan(12 * 60000);
      expect(Math.abs(signed(angleAt(t, 'Phase') - angle))).toBeLessThan(0.001);
    }
  });

  it('places 2027 seasons within six minutes of USNO reference times', () => {
    for (const [angle, date] of [
      [0, '2027-03-20T20:25:00Z'],
      [90, '2027-06-21T14:11:00Z'],
      [180, '2027-09-23T06:02:00Z'],
      [270, '2027-12-22T02:42:00Z'],
    ] as const) {
      const ref = Date.parse(date);
      const t = solveAngle(ref, 'Sun', angle, ref);
      expect(Math.abs(t - ref)).toBeLessThan(6 * 60000);
      expect(Math.abs(signed(angleAt(t, 'Sun') - angle))).toBeLessThan(0.001);
    }
  });
});
