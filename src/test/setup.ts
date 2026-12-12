import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has no modal dialogs. This approximation covers the behavior the shell relies on:
// the open state, focus moving inside, Esc cancelling, and the close event.
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function onDialogKeyDown(this: HTMLDialogElement, event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (this.dispatchEvent(new Event('cancel', { cancelable: true }))) this.close();
}

Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
    this.addEventListener('keydown', onDialogKeyDown);
    this.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  },
  close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.removeEventListener('keydown', onDialogKeyDown);
    this.dispatchEvent(new Event('close'));
  },
});

if (!Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'open')) {
  Object.defineProperty(HTMLDialogElement.prototype, 'open', {
    get(this: HTMLDialogElement) {
      return this.hasAttribute('open');
    },
  });
}

/** Replaces `matchMedia` with queries that never match; tests override it as needed. */
export function stubMatchMedia(matches: (query: string) => boolean = () => false) {
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matches(query);
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    change(next: (query: string) => boolean) {
      matches = next;
      for (const listener of listeners) listener();
    },
  };
}

stubMatchMedia();
vi.stubGlobal('scrollTo', () => undefined);

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  document.title = '';
  stubMatchMedia();
});
