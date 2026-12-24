import type { ExperimentProps } from '../types';
import { RockingRedStage } from './RockingRedStage';

/** 005 Rocking Red — bentwood rocking physics, mathematical spirals, dry-brush swirls, and logo resolve. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <RockingRedStage reducedMotion={reducedMotion} />;
}
