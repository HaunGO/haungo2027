import type { ExperimentProps } from '../types';
import { Nasa } from './Nasa';

/** 008 NASA: a planet insignia with HAUNGO.net and stars that glimmer under the pointer. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <Nasa reducedMotion={reducedMotion} />;
}
