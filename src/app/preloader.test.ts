import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdPreloader, PRELOADER_DELAY_MS, releasePreloader } from './preloader';

function mountPreloader(state: string): HTMLElement {
  const node = document.createElement('div');
  node.id = 'hg-preloader';
  node.dataset.state = state;
  document.body.replaceChildren(node);
  return node;
}

describe('preloader controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    releasePreloader();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('never appears for waits shorter than the threshold', () => {
    const node = mountPreloader('idle');
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS - 1);
    releasePreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS * 2);
    expect(node.dataset.state).toBe('idle');
  });

  it('appears once a wait reaches the threshold', () => {
    const node = mountPreloader('idle');
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS - 1);
    expect(node.dataset.state).toBe('idle');
    vi.advanceTimersByTime(1);
    expect(node.dataset.state).toBe('visible');
  });

  it('does not restart the threshold for overlapping waits', () => {
    const node = mountPreloader('idle');
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS / 2);
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS / 2);
    expect(node.dataset.state).toBe('visible');
  });

  it('hides at once when content is ready and fades out over it', () => {
    const node = mountPreloader('idle');
    const animate = vi.fn();
    node.animate = animate;
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS);
    node.style.opacity = '1';

    releasePreloader();

    expect(node.dataset.state).toBe('idle');
    expect(animate).toHaveBeenCalledWith(
      [
        { opacity: 1, visibility: 'visible' },
        { opacity: 0, visibility: 'visible' },
      ],
      expect.objectContaining({ duration: 240 }),
    );
  });

  it('skips the fade when the preloader never became visible', () => {
    const node = mountPreloader('boot');
    const animate = vi.fn();
    node.animate = animate;
    node.style.opacity = '0';
    releasePreloader();
    expect(node.dataset.state).toBe('idle');
    expect(animate).not.toHaveBeenCalled();
  });

  it('leaves the boot preloader on its own CSS delay until release', () => {
    const node = mountPreloader('boot');
    holdPreloader();
    vi.advanceTimersByTime(PRELOADER_DELAY_MS * 2);
    expect(node.dataset.state).toBe('boot');
    releasePreloader();
    expect(node.dataset.state).toBe('idle');
  });

  it('does nothing when the element is missing', () => {
    expect(() => {
      holdPreloader();
      vi.advanceTimersByTime(PRELOADER_DELAY_MS);
      releasePreloader();
    }).not.toThrow();
  });
});
