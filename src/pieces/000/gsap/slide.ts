import gsap from 'gsap';

export interface SlidePose {
  readonly letter: Element;
  readonly openX: number;
  readonly openY: number;
}

/** 1 is the open start pose. 0 is the overlapped wordmark. */
export function applySlide(poses: readonly SlidePose[], amount: number) {
  for (const pose of poses) {
    gsap.set(pose.letter, { x: pose.openX * amount, y: pose.openY * amount });
  }
}
