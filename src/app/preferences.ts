import { useSyncExternalStore } from 'react';

const SOUND_KEY = 'haungo:sound';
const LAST_SEEN_KEY = 'haungo:last-seen';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const soundListeners = new Set<() => void>();
let soundFallback = false;

function readSound(): boolean {
  try {
    return sessionStorage.getItem(SOUND_KEY) === 'on';
  } catch {
    return soundFallback;
  }
}

function subscribeSound(listener: () => void): () => void {
  soundListeners.add(listener);
  return () => soundListeners.delete(listener);
}

/** Sound is off by default and remembered for this browser session only. */
export function setSoundOn(on: boolean): void {
  soundFallback = on;
  try {
    sessionStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Storage can be unavailable (private modes); the in-memory value still applies.
  }
  for (const listener of soundListeners) listener();
}

export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribeSound, readSound, () => false);
}

function readReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function subscribeReducedMotion(listener: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
}

/** The experiment shown most recently in this session, so `/` can avoid repeating it. */
export function readLastSeen(): string | undefined {
  try {
    return sessionStorage.getItem(LAST_SEEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function rememberLastSeen(slug: string): void {
  try {
    sessionStorage.setItem(LAST_SEEN_KEY, slug);
  } catch {
    // Without storage, `/` may repeat the last experiment; nothing else depends on it.
  }
}
