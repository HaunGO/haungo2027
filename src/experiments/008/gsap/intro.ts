import gsap from 'gsap';

export const INTRO_LABEL = 'intro';

/** Fades the whole insignia in. Replay remounts the world and runs this again. */
export function createIntroTimeline(
  sky: Element,
  scene: Element,
  onComplete: () => void,
): gsap.core.Timeline {
  const timeline = gsap.timeline({
    onComplete,
    defaults: { ease: 'power2.out' },
  });
  timeline.addLabel(INTRO_LABEL);
  timeline.fromTo(sky, { opacity: 0 }, { opacity: 0.85, duration: 1.4 }, 0);
  timeline.fromTo(scene, { opacity: 0 }, { opacity: 1, duration: 1.4 }, 0);
  timeline.addLabel('rest');
  return timeline;
}
