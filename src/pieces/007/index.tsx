import type { PieceProps } from '../types';
import { LegendStage } from './LegendStage';

/** 007 The Legend of HaunGo.net: a looping valley and three crystals. */
export default function Piece({ reducedMotion }: PieceProps) {
  return <LegendStage reducedMotion={reducedMotion} />;
}
