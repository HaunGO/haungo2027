import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isDocumentReload,
  isInfoPath,
  keepExperimentOnNextReload,
  resetDocumentLoad,
  takeReloadReroll,
} from './reload';

function stubNavigation(type: string) {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type },
  ] as unknown as PerformanceEntryList);
}

afterEach(() => {
  resetDocumentLoad();
  vi.restoreAllMocks();
});

describe('document reload', () => {
  it('detects a browser refresh', () => {
    stubNavigation('reload');
    expect(isDocumentReload()).toBe(true);
  });

  it('ignores ordinary visits and history moves', () => {
    stubNavigation('navigate');
    expect(isDocumentReload()).toBe(false);
    stubNavigation('back_forward');
    expect(isDocumentReload()).toBe(false);
  });
});

describe('reload re-roll', () => {
  it('re-rolls once on refresh, then leaves later navigations alone', () => {
    stubNavigation('reload');
    expect(takeReloadReroll()).toBe(true);
    expect(takeReloadReroll()).toBe(false);
  });

  it('does not re-roll a first visit', () => {
    stubNavigation('navigate');
    expect(takeReloadReroll()).toBe(false);
  });

  it('keeps the current world when Retry or chunk recovery asked for it', () => {
    stubNavigation('reload');
    keepExperimentOnNextReload();
    expect(takeReloadReroll()).toBe(false);
    expect(sessionStorage.getItem('haungo:keep-experiment')).toBeNull();
  });
});

describe('info paths', () => {
  it('recognizes the info view of the current slug', () => {
    expect(isInfoPath(new Request('http://local/001/info'), '001')).toBe(true);
    expect(isInfoPath(new Request('http://local/001'), '001')).toBe(false);
    expect(isInfoPath(new Request('http://local/002/info'), '001')).toBe(false);
  });
});
