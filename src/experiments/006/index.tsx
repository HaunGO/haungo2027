import type { ExperimentProps } from '../types';
import { GildedStage } from './GildedStage';

/** 006 Gilded Wordmark — the approved antique-gold HAUNGO.net sculpture, forged from darkness. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return <GildedStage reducedMotion={reducedMotion} />;
}
