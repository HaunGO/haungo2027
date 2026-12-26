import { data, redirect, replace, type RouteObject } from 'react-router';
import type { Registry } from '../experiments/registry';
import { getControlState, pickRandom } from '../experiments/selection';
import type { Experiment } from '../experiments/types';
import type { ArchiveData } from '../pages/ArchivePage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ExperimentRoute, InfoRoute, type ExperimentData, type InfoData } from './ExperimentRoute';
import { readLastSeen } from './preferences';
import { isReloading } from './recovery';
import { isInfoPath, takeReloadReroll } from './reload';
import { RootLayout } from './RootLayout';
import { ExperimentError, RootError } from './RouteErrors';

function notFound() {
  return data(null, { status: 404, statusText: 'Not Found' });
}

function find(registry: Registry, slug: string | undefined): Experiment {
  const experiment = slug === undefined ? undefined : registry.get(slug);
  if (!experiment) throw notFound();
  return experiment;
}

async function loaded<T>(load: Promise<T>, what: string): Promise<T> {
  // Vite resolves undefined when chunk recovery cancels a failed import's error.
  const module = (await load) as T | undefined;
  if (module) return module;
  // A recovery reload is underway: keep waiting rather than flash an error.
  if (isReloading()) await new Promise<never>(() => undefined);
  throw new Error(`${what} did not load`);
}

function Nothing() {
  return null;
}

/** Route tree for a registry; tests pass fixture registries to an in-memory router. */
export function createRoutes(registry: Registry): RouteObject[] {
  // After the first render, visits to `/` push history; the very first one replaces it.
  let rendered = false;
  const markRendered = () => {
    rendered = true;
  };

  return [
    {
      id: 'root',
      element: <RootLayout onReady={markRendered} />,
      errorElement: <RootError />,
      HydrateFallback: Nothing,
      children: [
        {
          path: 'archive',
          loader: (): ArchiveData => ({ experiments: registry.published }),
          lazy: async () => ({
            Component: (await loaded(import('../pages/ArchivePage'), 'The archive')).ArchivePage,
          }),
        },
        {
          path: 'about',
          lazy: async () => ({
            Component: (await loaded(import('../pages/AboutPage'), 'About')).AboutPage,
          }),
        },
        {
          path: 'styleguide',
          lazy: async () => ({
            Component: (await loaded(import('../pages/StyleguidePage'), 'The styleguide'))
              .StyleguidePage,
          }),
        },
        {
          index: true,
          loader: () => {
            // Consume a refresh here so the world `/` chooses is not re-rolled again.
            takeReloadReroll();
            const target = pickRandom(registry.published, readLastSeen());
            const to = target ? `/${target.slug}` : '/archive';
            return rendered ? redirect(to) : replace(to);
          },
        },
        {
          id: 'experiment',
          path: ':slug',
          loader: async ({ params, request }): Promise<ExperimentData | Response> => {
            const reroll = takeReloadReroll();
            const experiment = find(registry, params.slug);
            // Refreshing a world opens a different published one. Direct links and the
            // info view still open the experiment they name.
            if (reroll && !isInfoPath(request, experiment.slug)) {
              const target = pickRandom(registry.published, experiment.slug);
              if (target && target.slug !== experiment.slug) return replace(`/${target.slug}`);
            }
            const module = await loaded(experiment.load(), `Experiment "${experiment.slug}"`);
            return {
              experiment,
              Component: module.default,
              controls: getControlState(registry.published, experiment, registry.all),
            };
          },
          element: <ExperimentRoute />,
          errorElement: <ExperimentError />,
          children: [
            {
              path: 'info',
              loader: async ({ params }): Promise<InfoData> => {
                const experiment = find(registry, params.slug);
                return { experiment, html: await experiment.loadInfo() };
              },
              element: <InfoRoute />,
            },
          ],
        },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ];
}
