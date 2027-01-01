import gsap from 'gsap';
import { applySlide, type SlidePose } from './slide';

export const INTRO_LABEL = 'intro';

export const INTRO = {
  fadeDuration: 1,
  fadeStagger: 1.2,
  fadeRise: 0,
  hold: 0.1,
  gatherDuration: 1.2,
  land: 0.2,
} as const;

export interface IntroWord {
  readonly letters: readonly Element[];
}

/** Fade the spoken words in and slide every letter into the wordmark. Shape and sheen follow on their own. */
export function createIntroTimeline(
  words: readonly IntroWord[],
  poses: readonly SlidePose[],
  svg: SVGSVGElement,
  openScale: number,
  onComplete: () => void,
): gsap.core.Timeline {
  const timeline = gsap.timeline({
    onComplete,
    defaults: { ease: 'power2.out' },
    delay: 0.8,
  });
  const slide = { amount: 1 };

  const startY = new Map(poses.map((pose) => [pose.letter, pose.openY]));
  const yOf = (_: number, letter: Element) => startY.get(letter) ?? 0;

  timeline.addLabel(INTRO_LABEL);
  words.forEach((word, index) => {
    timeline.fromTo(
      word.letters,
      { opacity: 0, y: (i: number, letter: Element) => yOf(i, letter) + INTRO.fadeRise },
      { opacity: 1, y: yOf, duration: INTRO.fadeDuration },
      index * INTRO.fadeStagger,
    );
  });
  timeline.addLabel('open');
  timeline.to({}, { duration: INTRO.hold });
  timeline.addLabel('gather');
  timeline.to(slide, {
    amount: 0,
    duration: INTRO.gatherDuration,
    ease: 'power3.inOut',
    onUpdate: () => {
      applySlide(poses, slide.amount);
    },
  });
  if (openScale !== 1) {
    timeline.to(svg, { scale: 1, duration: INTRO.gatherDuration, ease: 'power3.inOut' }, 'gather');
  }
  timeline.to({}, { duration: INTRO.land });
  timeline.addLabel('shape');
  return timeline;
}
