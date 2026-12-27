import gsap from 'gsap';

export const INTRO_LABEL = 'intro';

/** Basic staggered intro: each letter fades up into its rest pose. */
export function createIntroTimeline(
  letters: Element[],
  onComplete: () => void,
): gsap.core.Timeline {
  const timeline = gsap.timeline({
    onComplete,
    defaults: { ease: 'power2.out' },
  });
  timeline.addLabel(INTRO_LABEL);
  timeline.fromTo(
    letters,
    { y: 18, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.7, stagger: 0.06 },
  );
  timeline.addLabel('rest');
  return timeline;
}
