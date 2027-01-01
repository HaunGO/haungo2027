import type { PieceProps } from '../types';
import { RockingRedStage } from './RockingRedStage';

/** 005 Rocking Red — bentwood rocking physics, calligraphic swoops, and logo resolve. */
export default function Piece({ reducedMotion }: PieceProps) {
  return <RockingRedStage reducedMotion={reducedMotion} />;
}
