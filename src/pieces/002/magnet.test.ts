import { describe, expect, it } from 'vitest';
import {
  MAGNET_COLOR_DURATION,
  MAGNET_GOLD,
  MAGNET_GOLD_FILL,
  MAGNET_GOLD_FILL_ID,
  MAGNET_GOLD_LAYER_ID,
  MAGNET_LIGHT_ID,
  MAGNET_METAL_FILTER_ID,
  MAGNET_RADIUS_PX,
  magnetRadius,
  MAGNET_REST,
  MAGNET_SHEEN_ID,
  MAGNET_SHEEN_OPACITY,
  magnetGoldAmount,
  magnetPose,
  magnetPull,
  sheenBand,
  TOUCH_PUSH_PX,
  touchPose,
} from './magnet';

describe('magnetPose', () => {
  it('stays at rest when the pointer is outside the radius', () => {
    expect(magnetPose(MAGNET_RADIUS_PX, 0)).toEqual(MAGNET_REST);
  });

  it('leans toward the pointer and stretches along the pull', () => {
    const pose = magnetPose(40, 0);
    expect(pose.x).toBeGreaterThan(0);
    expect(pose.y).toBeCloseTo(0, 5);
    expect(pose.rotation).toBeGreaterThan(0);
    expect(pose.scaleX).toBeGreaterThan(1);
  });

  it('treats a pointer on the letter center as a full pull', () => {
    expect(magnetPull(0, 0)).toBe(1);
    expect(magnetGoldAmount(magnetPull(0, 0))).toBe(1);
    expect(magnetPose(0, 0).scaleX).toBeGreaterThan(1);
  });

  it('pulls harder when the pointer is closer', () => {
    expect(magnetPose(20, 0).x).toBeGreaterThan(magnetPose(120, 0).x);
  });
});

describe('magnet gold rollover', () => {
  it('keeps the gold overlay hidden when the pointer is outside the radius', () => {
    expect(magnetPull(MAGNET_RADIUS_PX, 0)).toBe(0);
    expect(magnetGoldAmount(0)).toBe(0);
  });

  it('turns a pulled letter solid gold and leaves distant letters ivory', () => {
    const near = magnetPull(24, 0);
    const far = magnetPull(140, 0);
    expect(near).toBeGreaterThan(far);
    expect(magnetGoldAmount(near)).toBe(1);
    expect(magnetGoldAmount(far)).toBe(1);
    expect(magnetGoldAmount(1)).toBe(1);
    expect(magnetGoldAmount(0)).toBe(0);
  });

  it('keeps a metallic gold palette with a pointer-driven sheen band', () => {
    expect(MAGNET_GOLD_FILL_ID).toBe('untitled-gold');
    expect(MAGNET_GOLD_LAYER_ID).toBe('untitled-gold-layer');
    expect(MAGNET_GOLD_FILL).toBe('url(#untitled-gold)');
    expect(MAGNET_METAL_FILTER_ID).toBe('untitled-metal');
    expect(MAGNET_LIGHT_ID).toBe('untitled-light');
    expect(MAGNET_SHEEN_ID).toBe('untitled-sheen');
    expect(MAGNET_GOLD.lip).toBe('#fff6cc');
    expect(MAGNET_GOLD.band).toBe('#8a5a0c');
    expect(MAGNET_SHEEN_OPACITY).toBe(0.9);
    expect(MAGNET_COLOR_DURATION).toBeGreaterThan(0.2);
    expect(sheenBand(120)).toEqual({ x1: 68, x2: 172 });
  });
});

describe('magnet reach', () => {
  it('gilds only part of the word for a finger, and never reaches farther than the mouse', () => {
    expect(magnetRadius(false, 378)).toBe(MAGNET_RADIUS_PX);
    expect(magnetRadius(true, 378)).toBeLessThan(378 / 3);
    expect(magnetRadius(true, 2000)).toBe(MAGNET_RADIUS_PX);
  });
});

describe('touch push', () => {
  it('moves letters away from the finger, about three times as far as the mouse lean', () => {
    const touch = touchPose(20, 0, 110, 200, 200);
    const mouse = magnetPose(20, 0, 110);
    expect(touch.x).toBeLessThan(0);
    expect(Math.abs(touch.x) / mouse.x).toBeCloseTo(3);
  });

  it('lifts a letter that is dead under the finger', () => {
    expect(touchPose(0, 0, 110, 200, 200).y).toBe(-TOUCH_PUSH_PX);
  });

  it('keeps letters on the screen by sending the rest of the push up', () => {
    const pose = touchPose(20, 0, 110, 4, 200);
    expect(pose.x).toBe(-4);
    expect(pose.y).toBeLessThan(-30);
  });
});
