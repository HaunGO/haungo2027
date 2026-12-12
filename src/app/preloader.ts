/** Waits shorter than this never show the preloader. Matches the boot delay in index.html. */
export const PRELOADER_DELAY_MS = 400;
const FADE_OUT_MS = 240;

let pending: ReturnType<typeof setTimeout> | undefined;

function preloaderElement(): HTMLElement | null {
  return document.getElementById('hg-preloader');
}

/** A wait has begun. The preloader appears only if it is still waiting after the threshold. */
export function holdPreloader(): void {
  const node = preloaderElement();
  if (node?.dataset.state !== 'idle' || pending !== undefined) return;
  pending = setTimeout(() => {
    pending = undefined;
    node.dataset.state = 'visible';
  }, PRELOADER_DELAY_MS);
}

/** Content is ready: cancel a pending appearance, or fade out over the content. */
export function releasePreloader(): void {
  clearTimeout(pending);
  pending = undefined;
  const node = preloaderElement();
  if (!node || node.dataset.state === 'idle') return;
  const opacity = Number.parseFloat(getComputedStyle(node).opacity) || 0;
  node.dataset.state = 'idle';
  if (opacity > 0 && typeof node.animate === 'function') {
    node.animate(
      [
        { opacity, visibility: 'visible' },
        { opacity: 0, visibility: 'visible' },
      ],
      { duration: FADE_OUT_MS, easing: 'ease-out' },
    );
  }
}
