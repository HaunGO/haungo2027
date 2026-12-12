import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { stubMatchMedia } from '../test/setup';
import {
  readLastSeen,
  rememberLastSeen,
  setSoundOn,
  useReducedMotion,
  useSoundOn,
} from './preferences';

describe('sound preference', () => {
  it('starts off', () => {
    const { result } = renderHook(() => useSoundOn());
    expect(result.current).toBe(false);
  });

  it('updates every subscriber and lasts for the session only', () => {
    const first = renderHook(() => useSoundOn());
    const second = renderHook(() => useSoundOn());

    act(() => {
      setSoundOn(true);
    });

    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);
    expect(sessionStorage.getItem('haungo:sound')).toBe('on');
    expect(localStorage.length).toBe(0);
  });

  it('restores the session value on mount', () => {
    sessionStorage.setItem('haungo:sound', 'on');
    const { result } = renderHook(() => useSoundOn());
    expect(result.current).toBe(true);
  });
});

describe('reduced motion preference', () => {
  it('follows prefers-reduced-motion as it changes', () => {
    const media = stubMatchMedia(() => false);
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);

    act(() => {
      media.change((query) => query === '(prefers-reduced-motion: reduce)');
    });

    expect(result.current).toBe(true);
  });
});

describe('last seen experiment', () => {
  it('is remembered for the session', () => {
    expect(readLastSeen()).toBeUndefined();
    rememberLastSeen('origin');
    expect(readLastSeen()).toBe('origin');
  });
});
