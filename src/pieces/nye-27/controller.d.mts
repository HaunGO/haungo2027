export interface ClockState {
  time: number;
  mode: 'paused' | 'play' | 'live';
  started: boolean;
}

export declare function mountSkyClock(
  root: HTMLElement,
  classes: Readonly<Record<string, string | undefined>>,
  options?: { reducedMotion?: boolean; initialState?: ClockState },
): { getState(): ClockState; dispose(): void };
