import { keepExperimentOnNextReload } from './reload';

const RELOADED_AT_KEY = 'haungo:chunk-reload';
const RELOAD_GUARD_MS = 10_000;

let reloading = false;

/** True once a recovery reload has started; loaders wait for it instead of failing. */
export function isReloading(): boolean {
  return reloading;
}

function lastReload(): number {
  try {
    return Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
  } catch {
    return Date.now();
  }
}

/**
 * A lazy chunk that fails to load usually means a new deploy replaced it. Reload once to pick up
 * the new build; a second failure within the guard window reaches the error state instead.
 */
export function installChunkRecovery(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (Date.now() - lastReload() < RELOAD_GUARD_MS) return;
    try {
      sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    } catch {
      return;
    }
    reloading = true;
    event.preventDefault();
    keepExperimentOnNextReload();
    window.location.reload();
  });
}
