import gsap from 'gsap';
import { ORIGIN_DURATION, ORIGIN_EASE } from './constants';
import { ASSEMBLY_START, LETTER_ORDER } from '../letterLayout';

export const ASSEMBLY_LABEL = 'assembly';

export interface AssemblyMotion {
  readonly order: readonly string[];
  readonly assemblyStart: Record<string, { x: number; y: number; rotation: number }>;
}

const DEFAULT_ASSEMBLY_MOTION: AssemblyMotion = {
  order: LETTER_ORDER,
  assemblyStart: ASSEMBLY_START,
};

/** Staggered elastic intro: each letter travels from its scatter pose to rest. */
export function createAssemblyTimeline(
  letters: Element[],
  onComplete: () => void,
  motion: AssemblyMotion = DEFAULT_ASSEMBLY_MOTION,
): gsap.core.Timeline {
  const timeline = gsap.timeline({
    onComplete,
    defaults: { ease: ORIGIN_EASE.elasticSettle },
  });
  timeline.addLabel(ASSEMBLY_LABEL);

  letters.forEach((node, index) => {
    const id = motion.order[index];
    if (!id) return;
    const start = motion.assemblyStart[id];
    if (!start) return;
    timeline.fromTo(
      node,
      { x: start.x, y: start.y, rotation: start.rotation, opacity: 0 },
      {
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        duration: ORIGIN_DURATION.assemblyLetter,
      },
      index * ORIGIN_DURATION.assemblyStagger,
    );
  });

  timeline.addLabel('rest');
  return timeline;
}
