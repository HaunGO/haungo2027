import type { ComponentType } from 'react';

export type PieceStatus = 'lab' | 'published';

/** Authored in each piece's `meta.ts`. Keep heavy imports out of that file. */
export interface PieceMeta {
  /** Three-digit catalogue number. Stable and never reused. */
  readonly id: string;
  /** URL segment. Must equal the folder name. */
  readonly slug: string;
  readonly title: string;
  /** One sentence for the collection pages and the info view. */
  readonly summary: string;
  /** Published pieces enter random entry and the Gallery. The Archive lists every piece. The Lab lists unfinished pieces. Previous/Next walks every piece by number. */
  readonly status: PieceStatus;
  /** When true, `/` opens this published piece instead of a random one. */
  readonly entry?: boolean;
  /** ISO date, YYYY-MM-DD. */
  readonly date: string;
  readonly capabilities: {
    /** Has an intro sequence that Replay restarts. */
    readonly intro: boolean;
    /** Has optional sound, which enables the Sound control. */
    readonly audio: boolean;
  };
  /** Hex colors the dock adopts over this piece; at least 4.5:1 against each other. */
  readonly controls: { readonly fg: string; readonly bg: string };
}

export interface PieceProps {
  readonly soundOn: boolean;
  readonly reducedMotion: boolean;
}

export type PieceComponent = ComponentType<PieceProps>;

export interface PieceModule {
  readonly default: PieceComponent;
}

export interface Piece extends PieceMeta {
  /** URL of the folder's 1200×630 `preview.jpg`, once captured. */
  readonly preview: string | undefined;
  /** URL of the folder's 640-wide `preview-sm.jpg`, when that variant exists. */
  readonly previewSm: string | undefined;
  readonly load: () => Promise<PieceModule>;
  /** Resolves to the HTML compiled from the folder's `info.md`. */
  readonly loadInfo: () => Promise<string>;
}
