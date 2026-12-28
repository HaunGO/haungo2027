import type { ExperimentProps } from '../types';
import { LegendStage } from './LegendStage';

/** 007 The Legend of HaunGo.net: a looping valley and three crystals. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <LegendStage reducedMotion={reducedMotion} />;
}
