import type { ComponentType } from 'react';

export type ExperimentStatus = 'lab' | 'published';

/** Authored in each experiment's `meta.ts`. Keep heavy imports out of that file. */
export interface ExperimentMeta {
  /** Three-digit catalogue number. Stable and never reused. */
  readonly id: string;
  /** URL segment. Must equal the folder name. */
  readonly slug: string;
  readonly title: string;
  /** One sentence for the archive and the info view. */
  readonly summary: string;
  /** Published experiments enter random entry and the archive. Previous/Next walks every world by number. */
  readonly status: ExperimentStatus;
  /** ISO date, YYYY-MM-DD. */
  readonly date: string;
  readonly capabilities: {
    /** Has an intro sequence that Replay restarts. */
    readonly intro: boolean;
    /** Has optional sound, which enables the Sound control. */
    readonly audio: boolean;
  };
  /** Hex colors the control rail adopts over this world; at least 4.5:1 against each other. */
  readonly controls: { readonly fg: string; readonly bg: string };
}

export interface ExperimentProps {
  readonly soundOn: boolean;
  readonly reducedMotion: boolean;
}

export type ExperimentComponent = ComponentType<ExperimentProps>;

export interface ExperimentModule {
  readonly default: ExperimentComponent;
}

export interface Experiment extends ExperimentMeta {
  /** URL of the folder's 1200×630 `preview.jpg`, once captured. */
  readonly preview: string | undefined;
  /** URL of the folder's 640-wide `preview-sm.jpg`, when that variant exists. */
  readonly previewSm: string | undefined;
  readonly load: () => Promise<ExperimentModule>;
  /** Resolves to the HTML compiled from the folder's `info.md`. */
  readonly loadInfo: () => Promise<string>;
}
