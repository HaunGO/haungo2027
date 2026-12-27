import gsap from 'gsap';

export interface SlidePose {
  readonly letter: Element;
  readonly openX: number;
}

/** 1 is the open, normally spaced pose. 0 is the overlapped lockup. */
export function applySlide(poses: readonly SlidePose[], amount: number) {
  for (const pose of poses) {
    gsap.set(pose.letter, { x: pose.openX * amount });
  }
}
