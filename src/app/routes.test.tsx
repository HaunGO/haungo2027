import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useEffect } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRegistry, type Registry } from '../experiments/registry';
import type { ExperimentModule, ExperimentProps } from '../experiments/types';
import { makeExperiment } from '../test/fixtures';
import { resetDocumentLoad } from './reload';
import { createRoutes } from './routes';

const lifecycle = { mounts: 0, unmounts: 0, activeLoops: 0 };

/** Runs an animation-frame loop, the kind of resource every experiment must release. */
function Looping({ reducedMotion }: ExperimentProps) {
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
  return <p>Looping world{reducedMotion ? ', still' : ''}</p>;
}

function Calm({ soundOn }: ExperimentProps) {
  return <p>Calm world, sound {soundOn ? 'on' : 'off'}</p>;
}

let fragileBroken = false;
function Fragile() {
  if (fragileBroken) throw new Error('Fragile world broke');
  return <p>Fragile world</p>;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

const alpha = makeExperiment(
  { id: '001', slug: 'alpha', title: 'Alpha', capabilities: { intro: true, audio: false } },
  Looping,
);
const beta = makeExperiment(
  { id: '002', slug: 'beta', title: 'Beta', capabilities: { intro: false, audio: true } },
  Calm,
);
const gamma = makeExperiment({ id: '003', slug: 'gamma', title: 'Gamma' }, Calm);
const draft = makeExperiment({ id: '000', slug: 'draft', title: 'Draft', status: 'lab' }, Calm);
const fragile = makeExperiment({ id: '090', slug: 'fragile', status: 'lab' }, Fragile);
const missing = makeExperiment({
  id: '091',
  slug: 'missing',
  status: 'lab',
  load: () => Promise.reject(new Error('chunk failed')),
});

const exhibition = createRegistry([alpha, beta, gamma, draft, fragile, missing]);

function renderApp(path: string, registry: Registry = exhibition) {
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
  return screen.getByRole('navigation', { name: 'Exhibition' });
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
  it('replaces / with a random published experiment, so Back never returns to it', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: '001 Alpha' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/alpha');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('skips the experiment seen last', async () => {
    sessionStorage.setItem('haungo:last-seen', 'alpha');
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router } = renderApp('/');
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('falls back to the archive when nothing is published', async () => {
    const { router } = renderApp('/', createRegistry([draft]));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/archive');
    });
  });

  it('pushes history for later visits to /', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const { router } = renderApp('/beta');
    await screen.findByText('Calm world, sound off');
    await act(() => router.navigate('/'));
    expect(router.state.location.pathname).toBe('/gamma');
    expect(router.state.historyAction).toBe('PUSH');
  });
});

describe('refreshing a world', () => {
  it('opens a different published experiment', async () => {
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

  it('keeps the info view of the current world', async () => {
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
});

describe('experiment routes', () => {
  it('renders deep links with the title in the heading and the document title', async () => {
    renderApp('/beta');
    expect(await screen.findByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();
    expect(document.title).toBe('002 Beta · HaunGo.net');
  });

  it('renders lab experiments by URL, kept out of search results', async () => {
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

  it('offers retry and the archive when an experiment fails to load', async () => {
    renderApp('/missing');
    expect(
      await screen.findByRole('heading', { name: 'This experiment didn’t arrive' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Browse the archive' })).toHaveAttribute(
      'href',
      '/archive',
    );
  });
});

describe('control rail', () => {
  it('links Previous and Next through the catalogue by number', async () => {
    renderApp('/alpha');
    await screen.findByText('Looping world');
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
    await screen.findByText('Looping world');
    const controls = within(rail());
    expect(controls.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(controls.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(controls.queryByRole('button', { name: 'Shuffle' })).not.toBeInTheDocument();
    expect(controls.queryByRole('button', { name: 'Sound' })).not.toBeInTheDocument();
    expect(controls.getByRole('button', { name: 'Replay' })).toBeVisible();
    expect(controls.getByRole('link', { name: 'Archive' })).toHaveAttribute('href', '/archive');
    expect(controls.getByRole('link', { name: '001 Alpha, info' })).toHaveAttribute(
      'href',
      '/alpha/info',
    );
  });

  it('steps from a laboratory piece to the next catalogue number', async () => {
    renderApp('/draft');
    await screen.findByText('Calm world, sound off');
    expect(within(rail()).getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(within(rail()).getByRole('link', { name: 'Next: 001 Alpha' })).toHaveAttribute(
      'href',
      '/alpha',
    );
    expect(within(rail()).getByRole('button', { name: 'Shuffle' })).toBeVisible();
  });

  it('keeps Next visible and disabled on the last world', async () => {
    renderApp('/gamma', createRegistry([draft, alpha, beta, gamma]));
    await screen.findByText('Calm world, sound off');
    expect(within(rail()).getByRole('link', { name: 'Previous: 002 Beta' })).toHaveAttribute(
      'href',
      '/beta',
    );
    expect(within(rail()).getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shuffles to another published experiment', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping world');
    await user.click(within(rail()).getByRole('button', { name: 'Shuffle' }));
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('toggles sound for the session and passes it to the experiment', async () => {
    const { user } = renderApp('/beta');
    const sound = await within(
      await screen.findByRole('navigation', { name: 'Exhibition' }),
    ).findByRole('button', { name: 'Sound' });
    expect(sound).toHaveAttribute('aria-pressed', 'false');
    await user.click(sound);
    expect(sound).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Calm world, sound on')).toBeInTheDocument();
  });

  it('keeps focus on the control used and announces the new experiment', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping world');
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
    await screen.findByText('Looping world');
    await act(() => router.navigate('/beta'));
    expect(screen.getByRole('heading', { level: 1, name: '002 Beta' })).toHaveFocus();
  });
});

describe('keyboard', () => {
  it('steps with the arrow keys when focus is outside the stage', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping world');
    await user.keyboard('{ArrowRight}');
    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    await user.keyboard('{ArrowLeft}');
    await screen.findByRole('heading', { level: 1, name: '001 Alpha' });
    expect(router.state.location.pathname).toBe('/alpha');
  });

  it('leaves the arrow keys to the experiment while focus is inside the stage', async () => {
    const { router, user } = renderApp('/alpha');
    const world = await screen.findByText('Looping world');
    world.tabIndex = 0;
    world.focus();
    await user.keyboard('{ArrowRight}');
    expect(router.state.location.pathname).toBe('/alpha');
  });
});

describe('experiment lifecycle', () => {
  it('remounts the experiment on Replay and releases the old instance', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping world');
    // StrictMode runs the effect twice on mount, so the first instance is already released.
    expect(lifecycle).toEqual({ mounts: 2, unmounts: 1, activeLoops: 1 });

    await user.click(within(rail()).getByRole('button', { name: 'Replay' }));

    expect(lifecycle).toEqual({ mounts: 4, unmounts: 3, activeLoops: 1 });
  });

  it('releases every loop when leaving', async () => {
    const { user } = renderApp('/alpha');
    await screen.findByText('Looping world');
    await user.click(within(rail()).getByRole('link', { name: 'Next: 002 Beta' }));
    await screen.findByText('Calm world, sound off');
    expect(lifecycle.activeLoops).toBe(0);
  });

  it('keeps showing the current world until the next one is ready', async () => {
    const slow = deferred<ExperimentModule>();
    const registry = createRegistry([
      beta,
      makeExperiment({ id: '004', slug: 'slow', load: () => slow.promise }),
    ]);
    const { router } = renderApp('/beta', registry);
    await screen.findByText('Calm world, sound off');

    void router.navigate('/slow');
    await waitFor(() => {
      expect(router.state.navigation.state).toBe('loading');
    });
    expect(screen.getByRole('heading', { level: 1, name: '002 Beta' })).toBeInTheDocument();

    await act(async () => {
      slow.resolve({ default: () => <p>Slow world</p> });
      await slow.promise;
    });
    expect(await screen.findByText('Slow world')).toBeInTheDocument();
  });

  it('ignores a stale load when a newer navigation wins', async () => {
    const slow = deferred<ExperimentModule>();
    const registry = createRegistry([
      alpha,
      beta,
      makeExperiment({ id: '004', slug: 'slow', load: () => slow.promise }),
    ]);
    const { router } = renderApp('/alpha', registry);
    await screen.findByText('Looping world');

    void router.navigate('/slow');
    await act(() => router.navigate('/beta'));
    await act(async () => {
      slow.resolve({ default: () => <p>Slow world</p> });
      await slow.promise;
    });

    expect(router.state.location.pathname).toBe('/beta');
    expect(screen.getByText('Calm world, sound off')).toBeInTheDocument();
    expect(screen.queryByText('Slow world')).not.toBeInTheDocument();
  });

  it('contains a crash to the stage and keeps the rail usable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fragileBroken = true;
    const { user } = renderApp('/fragile');

    expect(await screen.findByRole('alert')).toHaveTextContent('This world stopped unexpectedly');
    expect(within(rail()).getByRole('link', { name: 'Archive' })).toBeVisible();

    fragileBroken = false;
    await user.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Fragile world')).toBeInTheDocument();
  });

  it('passes reduced motion to the experiment', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    renderApp('/alpha');
    expect(await screen.findByText('Looping world, still')).toBeInTheDocument();
  });
});

describe('info dialog', () => {
  it('opens from the caption, moves focus inside, and returns it after Esc', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping world');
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
    // The dialog closes over the running world. The second mount is StrictMode's.
    expect(lifecycle.mounts).toBe(2);
  });

  it('opens from a deep link and closes to the experiment', async () => {
    const { router, user } = renderApp('/beta/info');
    const dialog = await screen.findByRole('dialog', { name: 'Beta' });
    expect(router.state.location.pathname).toBe('/beta/info');
    expect(screen.getByText('Calm world, sound off')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/beta');
    });
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('closes when Back leaves the info route', async () => {
    const { router, user } = renderApp('/alpha');
    await screen.findByText('Looping world');
    await user.click(within(rail()).getByRole('link', { name: '001 Alpha, info' }));
    await screen.findByRole('dialog');

    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe('/alpha');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('site pages', () => {
  it('lists published experiments in the archive, each linking to its world', async () => {
    const { router, user } = renderApp('/archive');
    expect(await screen.findByRole('heading', { level: 1, name: 'Archive' })).toBeInTheDocument();
    expect(document.title).toBe('Archive · HaunGo.net');
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(['Alpha', 'Beta', 'Gamma']);

    await user.click(screen.getByRole('link', { name: '002 Beta' }));

    await screen.findByRole('heading', { level: 1, name: '002 Beta' });
    expect(router.state.location.pathname).toBe('/beta');
  });

  it('shows an empty archive when nothing is published', async () => {
    renderApp('/archive', createRegistry([draft]));
    expect(await screen.findByText(/Nothing is published yet/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('links About to brandonhaun.com and the styleguide', async () => {
    const { router, user } = renderApp('/about');
    await screen.findByRole('heading', { level: 1, name: 'About' });
    expect(screen.getByRole('link', { name: 'brandonhaun.com' })).toHaveAttribute(
      'href',
      'https://brandonhaun.com/',
    );

    await user.click(screen.getByRole('link', { name: 'styleguide' }));

    await screen.findByRole('heading', { level: 1, name: 'Styleguide' });
    expect(router.state.location.pathname).toBe('/styleguide');
  });

  it('shows the real rail in every state, each specimen with its own landmark name', async () => {
    const { user } = renderApp('/styleguide');
    await screen.findByRole('heading', { level: 1, name: 'Styleguide' });
    expect(screen.queryByRole('navigation', { name: 'Exhibition' })).not.toBeInTheDocument();
    const specimens = screen.getAllByRole('navigation', { name: /specimen$/ });
    expect(specimens.map((nav) => nav.getAttribute('aria-label'))).toEqual([
      'Rail specimen',
      'Rail restyled by a light world specimen',
      'Rail at the first world specimen',
      'Rail at the last world specimen',
      'Rail, hover state specimen',
      'Rail, focus state specimen',
      'Rail, active state specimen',
    ]);

    const [first] = specimens;
    if (!first) throw new Error('No rail specimen');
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
