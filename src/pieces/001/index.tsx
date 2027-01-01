import type { PieceProps } from '../types';
import { GooStage } from './GooStage';

/** 001 Goo: the Georgia wordmark as warm wax to poke, pull and smear. */
export default function Piece({ reducedMotion }: PieceProps) {
  return <GooStage reducedMotion={reducedMotion} />;
}
