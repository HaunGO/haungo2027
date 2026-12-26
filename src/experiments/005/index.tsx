import type { ExperimentProps } from '../types';
import { RockingRedStage } from './RockingRedStage';

/** 005 Rocking Red — bentwood rocking physics, calligraphic swoops, and logo resolve. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <RockingRedStage reducedMotion={reducedMotion} />;
}
