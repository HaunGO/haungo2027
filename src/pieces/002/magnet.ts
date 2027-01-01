export interface MagnetPose {
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

export const MAGNET_REST: MagnetPose = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
};

/** How far a letter can feel the pointer, in CSS pixels. */
export const MAGNET_RADIUS_PX = 220;

/** A finger reaches this share of the word, so a phone gilds a few letters and not all of them. */
const TOUCH_REACH = 0.3;

export function magnetRadius(touch: boolean, markWidth: number): number {
  return touch ? Math.min(MAGNET_RADIUS_PX, markWidth * TOUCH_REACH) : MAGNET_RADIUS_PX;
}

export const MAGNET_GOLD = {
  lip: '#fff6cc',
  crown: '#f6dc7a',
  face: '#e8b423',
  mid: '#c49212',
  band: '#8a5a0c',
  bounce: '#d4a017',
  floor: '#f0cc55',
  rim: '#7a5410',
  bevel: '#4a3008',
  sheen: '#fff8dc',
  light: '#fff6d0',
} as const;

/** Vertical metal fill, bevel light, and pointer-driven sheen for magnetized letters. */
export const MAGNET_GOLD_FILL_ID = 'untitled-gold';
export const MAGNET_GOLD_LAYER_ID = 'untitled-gold-layer';
export const MAGNET_METAL_FILTER_ID = 'untitled-metal';
export const MAGNET_LIGHT_ID = 'untitled-light';
export const MAGNET_SHEEN_ID = 'untitled-sheen';
export const MAGNET_SHEEN_LAYER_ID = 'untitled-sheen-layer';
export const MAGNET_GOLD_FILL = `url(#${MAGNET_GOLD_FILL_ID})`;
export const MAGNET_METAL_FILTER = `url(#${MAGNET_METAL_FILTER_ID})`;

/** Width of the moving sheen band, in SVG user units. */
export const MAGNET_SHEEN_HALF_WIDTH = 52;

/** Peak sheen opacity once a letter is fully pulled. */
export const MAGNET_SHEEN_OPACITY = 0.9;

/** Extrusion offset for the bronze underside, in SVG user units. */
export const MAGNET_EXTRUDE_X = 1.35;
export const MAGNET_EXTRUDE_Y = 2.05;

/** Seconds for ivory and gold to ease into each other. */
export const MAGNET_COLOR_DURATION = 0.36;

const MAX_PULL_PX = 16;
/** Under a finger the letters are pushed clear of the thumb instead: three times the mouse lean. */
export const TOUCH_PUSH_PX = 48;
const MAX_ROTATION_DEG = 7;
const MAX_STRETCH = 0.08;

function smooth01(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/** 0 at rest or outside the radius; 1 when the pointer sits on the letter. */
export function magnetPull(dx: number, dy: number, radius = MAGNET_RADIUS_PX): number {
  const distance = Math.hypot(dx, dy);
  if (distance >= radius) return 0;
  if (distance < 0.001) return 1;
  return smooth01(1 - distance / radius);
}

/** Solid gold once a letter is pulled; ivory only at rest. */
export function magnetGoldAmount(pull: number): number {
  return pull > 0.02 ? 1 : 0;
}

/** Place the sheen band so its bright center sits on the pointer. */
export function sheenBand(pointerX: number): { x1: number; x2: number } {
  return {
    x1: pointerX - MAGNET_SHEEN_HALF_WIDTH,
    x2: pointerX + MAGNET_SHEEN_HALF_WIDTH,
  };
}

/**
 * Lean, tilt, and squash a letter toward the pointer.
 * `dx`/`dy` are pointer minus letter center, in CSS pixels.
 * Returned `x`/`y` stay in CSS pixels; the caller converts them into SVG units.
 */
export function magnetPose(dx: number, dy: number, radius = MAGNET_RADIUS_PX): MagnetPose {
  const distance = Math.hypot(dx, dy);
  const pull = magnetPull(dx, dy, radius);
  if (pull === 0) return MAGNET_REST;
  if (distance < 0.001) {
    return { ...MAGNET_REST, scaleX: 1 + MAX_STRETCH * 0.35, scaleY: 1 - 0.03 };
  }

  const nx = dx / distance;
  const ny = dy / distance;

  return {
    x: nx * pull * MAX_PULL_PX,
    y: ny * pull * MAX_PULL_PX,
    rotation: nx * pull * MAX_ROTATION_DEG,
    scaleX: 1 + Math.abs(nx) * pull * MAX_STRETCH,
    scaleY: 1 + Math.abs(ny) * pull * MAX_STRETCH - pull * 0.03,
  };
}

/**
 * The touch counterpart of `magnetPose`: letters slide away from the finger, so a thumb does not
 * cover them. `roomLeft` and `roomRight` are the CSS pixels between the letter and the screen
 * edges; a push that would run out of room goes up or down instead.
 */
export function touchPose(
  dx: number,
  dy: number,
  radius: number,
  roomLeft: number,
  roomRight: number,
): MagnetPose {
  const pull = magnetPull(dx, dy, radius);
  if (pull === 0) return MAGNET_REST;
  const distance = Math.hypot(dx, dy);
  // Dead center has no direction, so the letter goes up, away from the hand.
  const nx = distance < 0.001 ? 0 : -dx / distance;
  const ny = distance < 0.001 ? -1 : -dy / distance;
  const push = pull * TOUCH_PUSH_PX;
  const x = Math.max(-Math.max(0, roomLeft), Math.min(Math.max(0, roomRight), nx * push));
  const spill = Math.abs(nx * push) - Math.abs(x);
  return {
    ...magnetPose(dx, dy, radius),
    x,
    y: ny * push + (ny > 0 ? spill : -spill),
    rotation: nx * pull * MAX_ROTATION_DEG,
  };
}
