const KEEP_KEY = 'haungo:keep-piece';

let handled = false;

function navigationType(): string | undefined {
  try {
    const [entry] = performance.getEntriesByType('navigation');
    return entry && 'type' in entry ? String(entry.type) : undefined;
  } catch {
    return undefined;
  }
}

/** True when this document was loaded by the browser's reload action. */
export function isDocumentReload(): boolean {
  return navigationType() === 'reload';
}

function consumeKeepPiece(): boolean {
  try {
    const keep = sessionStorage.getItem(KEEP_KEY) === '1';
    if (keep) sessionStorage.removeItem(KEEP_KEY);
    return keep;
  } catch {
    return false;
  }
}

/**
 * Retry and chunk recovery reload the current piece on purpose. The next document
 * load should keep that piece instead of treating the reload as a new visit.
 */
export function keepPieceOnNextReload(): void {
  try {
    sessionStorage.setItem(KEEP_KEY, '1');
  } catch {
    // Without storage, a recovery reload may open a different published piece.
  }
}

/**
 * A refresh is handled once per document: it returns to the entry piece when
 * one is marked, otherwise it opens a different published piece. Later in-app
 * navigations keep the URL they asked for, even though the navigation timing
 * entry stays `reload` for the rest of the session.
 */
export function takeReloadReroll(): boolean {
  if (handled) return false;
  handled = true;
  if (consumeKeepPiece()) return false;
  return isDocumentReload();
}

/** Starts a new document lifetime in unit tests. */
export function resetDocumentLoad(): void {
  handled = false;
}

/** `/:slug/info` is a reading view of the current piece, so a refresh stays there. */
export function isInfoPath(request: Request, slug: string | undefined): boolean {
  if (slug === undefined) return false;
  const path = new URL(request.url, 'http://local').pathname.replace(/\/$/, '');
  return path === `/${slug}/info`;
}
