import type { PieceProps } from '../types';
import { GildedStage } from './GildedStage';

/** 006 Gilded Wordmark — the approved antique-gold HAUNGO.net sculpture, forged from darkness. */
export default function Piece({ reducedMotion }: PieceProps) {
  return <GildedStage reducedMotion={reducedMotion} />;
}
