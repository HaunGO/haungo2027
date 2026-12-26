import type { ExperimentProps } from '../types';
import { GooStage } from './GooStage';

/** 001 Goo: the Georgia lockup as warm wax to poke, pull and smear. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <GooStage reducedMotion={reducedMotion} />;
}
