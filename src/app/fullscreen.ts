import { useSyncExternalStore } from 'react';

function subscribe(listener: () => void): () => void {
  document.addEventListener('fullscreenchange', listener);
  return () => {
    document.removeEventListener('fullscreenchange', listener);
  };
}

function isActive(): boolean {
  return document.fullscreenElement != null;
}

export interface Fullscreen {
  /** False where element fullscreen is unavailable, such as iPhone Safari. */
  readonly supported: boolean;
  readonly active: boolean;
  readonly toggle: () => void;
}

/** Fullscreen for the whole document, so the control rail stays available inside it. */
export function useFullscreen(): Fullscreen {
  const active = useSyncExternalStore(subscribe, isActive, () => false);
  return {
    supported: document.fullscreenEnabled,
    active,
    toggle: () => {
      const request = isActive()
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      request.catch(() => undefined);
    },
  };
}
