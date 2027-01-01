import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useEffect } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRegistry, type Registry } from '../pieces/registry';
import type { PieceModule, PieceProps } from '../pieces/types';
import { makePiece } from '../test/fixtures';
import { resetDocumentLoad } from './reload';
import { createRoutes } from './routes';

const lifecycle = { mounts: 0, unmounts: 0, activeLoops: 0 };

/** Runs an animation-frame loop, the kind of resource every piece must release. */
function Looping({ reducedMotion }: PieceProps) {
  useEffect(() => {
    lifecycle.mounts += 1;
    lifecycle.activeLoops += 1;
    let frame = requestAnimationFrame(function tick() {
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      lifecycle.activeLoops -= 1;
      lifecycle.unmounts += 1;
    };
  }, []);
  return <p>Looping piece{reducedMotion ? ', still' : ''}</p>;
}

function Calm({ soundOn }: PieceProps) {
  return <p>Calm piece, sound {soundOn ? 'on' : 'off'}</p>;
}

let fragileBroken = false;
function Fragile() {
  if (fragileBroken) throw new Error('Fragile piece broke');
  return <p>Fragile piece</p>;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

const alpha = makePiece(
  { id: '001', slug: 'alpha', title: 'Alpha', capabilities: { intro: true, audio: false } },
  Looping,
);
const beta = makePiece(
  { id: '002', slug: 'beta', title: 'Beta', capabilities: { intro: false, audio: true } },
  Calm,
);
const gamma = makePiece({ id: '003', slug: 'gamma', title: 'Gamma' }, Calm);
const draft = makePiece({ id: '000', slug: 'draft', title: 'Draft', status: 'lab' }, Calm);
const fragile = makePiece({ id: '090', slug: 'fragile', status: 'lab' }, Fragile);
const missing = makePiece({
  id: '091',
  slug: 'missing',
  status: 'lab',
  load: () => Promise.reject(new Error('chunk failed')),
});

const catalogue = createRegistry([alpha, beta, gamma, draft, fragile, missing]);

function renderApp(path: string, registry: Registry = catalogue) {
  const router = createMemoryRouter(createRoutes(registry), { initialEntries: [path] });
  const user = userEvent.setup();
  // Same StrictMode as main.tsx. It re-runs effects on mount, which is what dismissed the
  // info dialog by itself in dev.
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  return { router, user };
}

function rail() {
  return screen.getByRole('navigation', { name: 'Controls' });
}

function stubNavigation(type: string) {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type },
  ] as unknown as PerformanceEntryList);
}

beforeEach(() => {
  vi.restoreAllMocks();
  Object.assign(lifecycle, { mounts: 0, unmounts: 0, activeLoops: 0 });
  fragileBroken = false;
  resetDocumentLoad();
});

describe('entering at /', () => {
  it('replaces / with a random published piece, so Back never returns to it', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: '001 Alpha' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/alpha');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('skips the piece seen last', async () => {
    sessionStorage.setItem('haungo:last-seen', 'alpha');
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/');
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('opens the published entry piece when one is marked', async () => {
    const featured = makePiece({ id: '009', slug: '009', title: 'Sky', entry: true }, Calm);
    const { router } = renderApp('/', createRegistry([alpha, beta, featured]));
    expect(await screen.findByRole('heading', { level: 1, name: '009 Sky' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/009');
  });

  it('falls back to the Gallery when nothing is published', async () => {
    const { router } = renderApp('/', createRegistry([draft]));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/gallery');
    });
  });

  it('pushes history for later visits to /', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const { router } = renderApp('/beta');
    await screen.findByText('Calm piece, sound off');
    await act(() => router.navigate('/'));
    expect(router.state.location.pathname).toBe('/gamma');
    expect(router.state.historyAction).toBe('PUSH');
  });
});

describe('refreshing a piece', () => {
  it('opens a different published piece', async () => {
    stubNavigation('reload');
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/alpha');
    expect(await screen.findByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/beta');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('keeps a direct link on a first visit', async () => {
    stubNavigation('navigate');
    renderApp('/beta');
    expect(await screen.findByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();
  });

  it('keeps the info view of the current piece', async () => {
    stubNavigation('reload');
    const { router } = renderApp('/beta/info');
    expect(await screen.findByRole('dialog', { name: 'Beta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/beta/info');
  });

  it('does not re-roll later in-app navigation after a refresh', async () => {
    stubNavigation('reload');
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/alpha');
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    await act(() => router.navigate('/gamma'));
    expect(await screen.findByRole('heading', { level: 1, name: '003 Gamma' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/gamma');
  });

  it('returns to the entry piece on refresh when one is marked', async () => {
    stubNavigation('reload');
    const featured = makePiece({ id: '009', slug: '009', title: 'Sky', entry: true }, Calm);
    const { router } = renderApp('/alpha', createRegistry([alpha, beta, featured]));
    expect(await screen.findByRole('heading', { level: 1, name: '009 Sky' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/009');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('keeps the entry piece when that piece itself is refreshed', async () => {
    stubNavigation('reload');
    const featured = makePiece({ id: '009', slug: '009', title: 'Sky', entry: true }, Calm);
    const { router } = renderApp('/009', createRegistry([alpha, beta, featured]));
    expect(await screen.findByRole('heading', { level: 1, name: '009 Sky' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/009');
  });
});

describe('legacy piece slugs', () => {
  it('replace-redirects /nye-27 to /009', async () => {
    const featured = makePiece({ id: '009', slug: '009', title: 'Sky', entry: true }, Calm);
    const { router } = renderApp('/nye-27', createRegistry([alpha, beta, featured]));
    expect(await screen.findByRole('heading', { level: 1, name: '009 Sky' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/009');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('replace-redirects /nye-27/info to /009/info', async () => {
    const featured = makePiece({ id: '009', slug: '009', title: 'Sky', entry: true }, Calm);
    const { router } = renderApp('/nye-27/info', createRegistry([alpha, beta, featured]));
    expect(await screen.findByRole('dialog', { name: 'Sky' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/009/info');
    expect(router.state.historyAction).toBe('REPLACE');
  });
});

describe('piece routes', () => {
  it('renders deep links with the title in the heading and the document title', async () => {
    renderApp('/beta');
    expect(await screen.findByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();
    expect(document.title).toBe('002 Beta · HaunGo.net');
  });

  it('renders lab pieces by URL, kept out of search results', async () => {
    const robots = () => document.head.querySelector('meta[name="robots"]');
    const { router } = renderApp('/draft');
    expect(await screen.findByRole('heading', { level: 1, name: '000 Draft' })).toBeInTheDocument();
    expect(robots()).toHaveAttribute('content', 'noindex');

    await act(() => router.navigate('/alpha'));

    await screen.findByRole('heading', { level: 1, name: '001 Alpha' });
    expect(robots()).toBeNull();
  });

  it('shows not found for unknown slugs and deeper paths', async () => {
    renderApp('/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Nothing here' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Show me something' })).toHaveAttribute('href', '/');
  });

  it('offers retry and the Gallery when a piece fails to load', async () => {
    renderApp('/missing');
    expect(await screen.findByRole('heading', { name: 'This piece didn’t arrive' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Browse the Gallery' })).toHaveAttribute(
      'href',
      '/gallery',
    );
  });
});

describe('dock', () => {
  it('orders the dock as Previous, Replay, Random, Next, Gallery', async () => {
    renderApp('/alpha');
    await screen.findByText('Looping piece');
    const captions = [...rail().querySelectorAll('.hg-dock .hg-dock-button__caption')].map(
      (node) => node.textContent,
    );
    expect(captions).toEqual(['Previous', 'Replay', 'Random', 'Next', 'Gallery']);
    expect(within(rail()).getByRole('button', { name: 'Replay' })).toHaveAttribute('data-primary');
    expect(within(rail()).getByRole('button', { name: 'Random' })).toHaveAttribute('data-primary');
  });

  it('links Previous and Next through the catalogue by number', async () => {
    renderApp('/alpha');
    await screen.findByText('Looping piece');
    expect(within(rail()).getByRole('link', { name: 'Previous: 000 Draft' })).toHaveAttribute(
      'href',
      '/draft',
    );
    expect(within(rail()).getByRole('link', { name: 'Next: 002 Beta' })).toHaveAttribute(
      'href',
      '/beta',
    );
  });

  it('shows only the controls that apply', async () => {
    renderApp('/alpha', createRegistry([alpha]));
    await screen.findByText('Looping piece');
    const controls = within(rail());
    expect(controls.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(controls.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(controls.queryByRole('button', { name: 'Random' })).not.toBeInTheDocument();
    expect(controls.queryByRole('button', { name: 'Sound' })).not.toBeInTheDocument();
    expect(controls.getByRole('button', { name: 'Replay' })).toBeVisible();
    expect(controls.getByRole('button', { name: 'Replay' })).toHaveAttribute('data-primary');
    expect(controls.getByRole('link', { name: 'Gallery' })).toHaveAttribute('href', '/gallery');
    expect(controls.getByRole('link', { name: '001 Alpha, info' })).toHaveAttribute(
      'href',
      '/alpha/info',
    );
  });

  it('steps from a lab piece to the next catalogue number', async () => {
    renderApp('/draft');
    await screen.findByText('Calm piece, sound off');
    expect(within(rail()).getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(within(rail()).getByRole('link', { name: 'Next: 001 Alpha' })).toHaveAttribute(
      'href',
      '/alpha',
    );
    expect(within(rail()).getByRole('button', { name: 'Random' })).toBeVisible();
  });

  it('keeps Next visible and disabled on the last piece', async () => {
    renderApp('/gamma', createRegistry([draft, alpha, beta, gamma]));
    await screen.findByText('Calm piece, sound off');
    expect(within(rail()).getByRole('link', { name: 'Previous: 002 Beta' })).toHaveAttribute(
      'href',
      '/beta',
    );
    expect(within(rail()).getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shuffles to another published piece', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    await user.click(within(rail()).getByRole('button', { name: 'Random' }));
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('toggles sound for the session and passes it to the piece', async () => {
    const { user } = renderApp('/beta');
    const sound = await within(
      await screen.findByRole('navigation', { name: 'Controls' }),
    ).findByRole('button', { name: 'Sound' });
    expect(sound).toHaveAttribute('aria-pressed', 'false');
    await user.click(sound);
    expect(sound).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Calm piece, sound on')).toBeInTheDocument();
  });

  it('keeps focus on the control used and announces the new piece', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    const next = within(rail()).getByRole('link', { name: 'Next: 002 Beta' });
    await user.click(next);
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    const nextAfter = within(rail()).getByRole('link', { name: 'Next: 003 Gamma' });
    expect(nextAfter).toHaveFocus();
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('002 Beta');
    });
  });

  it('moves focus to the heading after navigating from outside the rail', async () => {
    const { router } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    await act(() => router.navigate('/beta'));
    expect(screen.getByRole('heading', { level: 1, name: '002 Beta' })).toHaveFocus();
  });
});

describe('keyboard', () => {
  it('steps with the arrow keys when focus is outside the stage', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    await user.keyboard('{ArrowRight}');
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    await user.keyboard('{ArrowLeft}');
    await screen.findByRole('heading', { level: 1, name: '001 Alpha' });
    expect(router.state.location.pathname).toBe('/alpha');
  });

  it('leaves the arrow keys to the piece while focus is inside the stage', async () => {
    const { router, user } = renderApp('/alpha');
    const piece = await screen.findByText('Looping piece');
    piece.tabIndex = 0;
    piece.focus();
    await user.keyboard('{ArrowRight}');
    expect(router.state.location.pathname).toBe('/alpha');
  });
});

describe('piece lifecycle', () => {
  it('remounts the piece on Replay and releases the old instance', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    // StrictMode runs the effect twice on mount, so the first instance is already released.
    expect(lifecycle).toEqual({ mounts: 2, unmounts: 1, activeLoops: 1 });

    await user.click(within(rail()).getByRole('button', { name: 'Replay' }));

    expect(lifecycle).toEqual({ mounts: 4, unmounts: 3, activeLoops: 1 });
  });

  it('releases every loop when leaving', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    await user.click(within(rail()).getByRole('link', { name: 'Next: 002 Beta' }));
    await screen.findByText('Calm piece, sound off');
    expect(lifecycle.activeLoops).toBe(0);
  });

  it('keeps showing the current piece until the next one is ready', async () => {
    const slow = deferred<PieceModule>();
    const registry = createRegistry([
      beta,
      makePiece({ id: '004', slug: 'slow', load: () => slow.promise }),
    ]);
    const { router } = renderApp('/beta', registry);
    await screen.findByText('Calm piece, sound off');

    void router.navigate('/slow');
    await waitFor(() => {
      expect(router.state.navigation.state).toBe('loading');
    });
    expect(screen.getByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();

    await act(async () => {
      slow.resolve({ default: () => <p>Slow piece</p> });
      await slow.promise;
    });
    expect(await screen.findByText('Slow piece')).toBeInTheDocument();
  });

  it('ignores a stale load when a newer navigation wins', async () => {
    const slow = deferred<PieceModule>();
    const registry = createRegistry([
      alpha,
      beta,
      makePiece({ id: '004', slug: 'slow', load: () => slow.promise }),
    ]);
    const { router } = renderApp('/alpha', registry);
    await screen.findByText('Looping piece');

    void router.navigate('/slow');
    await act(() => router.navigate('/beta'));
    await act(async () => {
      slow.resolve({ default: () => <p>Slow piece</p> });
      await slow.promise;
    });

    expect(router.state.location.pathname).toBe('/beta');
    expect(screen.getByText('Calm piece, sound off')).toBeInTheDocument();
    expect(screen.queryByText('Slow piece')).not.toBeInTheDocument();
  });

  it('contains a crash to the stage and keeps the rail usable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fragileBroken = true;
    const { user } = renderApp('/fragile');

    expect(await screen.findByRole('alert')).toHaveTextContent('This piece stopped unexpectedly');
    expect(within(rail()).getByRole('link', { name: 'Gallery' })).toBeVisible();

    fragileBroken = false;
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Fragile piece')).toBeInTheDocument();
  });

  it('passes reduced motion to the piece', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    renderApp('/alpha');
    expect(await screen.findByText('Looping piece, still')).toBeInTheDocument();
  });
});

describe('info dialog', () => {
  it('opens from the caption, moves focus inside, and returns it after Esc', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    const caption = within(rail()).getByRole('link', { name: '001 Alpha, info' });

    await user.click(caption);

    const dialog = await screen.findByRole('dialog', { name: 'Alpha' });
    expect(router.state.location.pathname).toBe('/alpha/info');
    expect(dialog).toHaveTextContent('Notes on alpha.');
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/alpha');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(rail()).getByRole('link', { name: '001 Alpha, info' })).toHaveFocus();
    // The dialog closes over the running piece. The second mount is StrictMode's.
    expect(lifecycle.mounts).toBe(2);
  });

  it('opens from a deep link and closes to the piece', async () => {
    const { router, user } = renderApp('/beta/info');
    const dialog = await screen.findByRole('dialog', { name: 'Beta' });
    expect(router.state.location.pathname).toBe('/beta/info');
    expect(screen.getByText('Calm piece, sound off')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/beta');
    });
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('closes when Back leaves the info route', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping piece');
    await user.click(within(rail()).getByRole('link', { name: '001 Alpha, info' }));
    await screen.findByRole('dialog');

    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe('/alpha');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('site pages', () => {
  it('lists published pieces in the Gallery, each linking to its piece', async () => {
    const { router, user } = renderApp('/gallery');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gallery' })).toBeInTheDocument();
    expect(document.title).toBe('Gallery · HaunGo.net');
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(['Alpha', 'Beta', 'Gamma']);

    await user.click(screen.getByRole('link', { name: '002 Beta' }));

    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('keeps the live site nav to Wut?', async () => {
    renderApp('/gallery');
    const nav = await screen.findByRole('navigation', { name: 'Site' });
    expect(within(nav).getByRole('link', { name: 'Wut?' })).toHaveAttribute('href', '/about');
    expect(within(nav).queryByRole('link', { name: 'Gallery' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Archive' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Lab' })).not.toBeInTheDocument();
  });

  it('shows Archive, Lab and Styleguide in the local nav during development', async () => {
    const { user, router } = renderApp('/gallery');
    const local = await screen.findByRole('navigation', { name: 'Local' });
    expect(within(local).getByRole('link', { name: 'Archive' })).toHaveAttribute(
      'href',
      '/archive',
    );
    expect(within(local).getByRole('link', { name: 'Lab' })).toHaveAttribute('href', '/lab');
    expect(within(local).getByRole('link', { name: 'Styleguide' })).toHaveAttribute(
      'href',
      '/styleguide',
    );

    await user.click(within(local).getByRole('link', { name: 'Lab' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Lab' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/lab');
  });

  it('keeps the local nav on a piece during development', async () => {
    renderApp('/alpha');
    expect(await screen.findByRole('navigation', { name: 'Local' })).toBeInTheDocument();
  });

  it('shows Wut? in the site nav on a piece', async () => {
    renderApp('/alpha');
    const nav = await screen.findByRole('navigation', { name: 'Site' });
    expect(within(nav).getByRole('link', { name: 'Wut?' })).toHaveAttribute('href', '/about');
    expect(within(nav).queryByRole('link', { name: 'Gallery' })).not.toBeInTheDocument();
  });

  it('lists every registered piece in the Archive, including lab work', async () => {
    renderApp('/archive');
    expect(await screen.findByRole('heading', { level: 1, name: 'Archive' })).toBeInTheDocument();
    expect(document.title).toBe('Archive · HaunGo.net');
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(['Draft', 'Alpha', 'Beta', 'Gamma', 'fragile', 'missing']);
    expect(screen.getByRole('link', { name: '000 lab Draft' })).toHaveAttribute('href', '/draft');
  });

  it('shows an empty Gallery when nothing is published', async () => {
    renderApp('/gallery', createRegistry([draft]));
    expect(await screen.findByText(/Nothing is published yet/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('lists unfinished pieces on the Lab page', async () => {
    renderApp('/lab');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lab' })).toBeInTheDocument();
    expect(document.title).toBe('Lab · HaunGo.net');
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(['Draft', 'fragile', 'missing']);
    expect(screen.getByRole('link', { name: '000 lab Draft' })).toHaveAttribute('href', '/draft');
    expect(screen.queryByRole('link', { name: '001 Alpha' })).not.toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
  });

  it('shows an empty Lab when every piece is published', async () => {
    renderApp('/lab', createRegistry([alpha, beta, gamma]));
    expect(await screen.findByText(/Nothing is in the lab yet/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('links About to brandonhaun.com and the styleguide', async () => {
    const { router, user } = renderApp('/about');
    await screen.findByRole('heading', { level: 1, name: 'About' });
    expect(screen.getByRole('link', { name: 'brandonhaun.com' })).toHaveAttribute(
      'href',
      'https://brandonhaun.com/',
    );

    const colophon = screen.getByRole('heading', { name: 'Colophon' }).closest('section');
    if (!colophon) throw new Error('Colophon section is missing');
    await user.click(within(colophon).getByRole('link', { name: 'styleguide' }));

    await screen.findByRole('heading', { level: 1, name: 'Styleguide' });
    expect(router.state.location.pathname).toBe('/styleguide');
  });

  it('shows the real dock in every state, each specimen with its own landmark name', async () => {
    const { user } = renderApp('/styleguide');
    await screen.findByRole('heading', { level: 1, name: 'Styleguide' });
    expect(screen.queryByRole('navigation', { name: 'Controls' })).not.toBeInTheDocument();
    const specimens = screen.getAllByRole('navigation', { name: /specimen$/ });
    expect(specimens.map((nav) => nav.getAttribute('aria-label'))).toEqual([
      'Dock specimen',
      'Dock restyled by a light piece specimen',
      'Dock at the first piece specimen',
      'Dock at the last piece specimen',
      'Dock, hover state specimen',
      'Dock, focus state specimen',
      'Dock, active state specimen',
    ]);

    const [first] = specimens;
    if (!first) throw new Error('No dock specimen');
    const sound = within(first).getByRole('button', { name: 'Sound' });
    expect(sound).toHaveAttribute('aria-pressed', 'false');
    await user.click(sound);
    expect(sound).toHaveAttribute('aria-pressed', 'true');
    expect(sessionStorage.getItem('haungo:sound')).toBeNull();

    expect(screen.getByRole('button', { name: 'Replay, disabled' })).toBeDisabled();
  });

  it('opens the dialog specimen and returns focus after Esc', async () => {
    const { user } = renderApp('/styleguide');
    const opener = await screen.findByRole('button', { name: 'Open the info view' });

    await user.click(opener);
    const dialog = await screen.findByRole('dialog', { name: 'Specimen' });
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });
});
