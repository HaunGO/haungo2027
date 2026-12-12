import { data, redirect, replace, type RouteObject } from 'react-router';
import type { Registry } from '../experiments/registry';
import { getControlState, pickRandom } from '../experiments/selection';
import type { Experiment, ExperimentComponent, ExperimentModule } from '../experiments/types';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ExperimentRoute, InfoRoute, type ExperimentData, type InfoData } from './ExperimentRoute';
import { readLastSeen } from './preferences';
import { isReloading } from './recovery';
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

async function importComponent(experiment: Experiment): Promise<ExperimentComponent> {
  // Vite resolves undefined when chunk recovery cancels a failed import's error.
  const module = (await experiment.load()) as ExperimentModule | undefined;
  if (module) return module.default;
  // A recovery reload is underway: keep waiting rather than flash an error.
  if (isReloading()) await new Promise<never>(() => undefined);
  throw new Error(`Experiment "${experiment.slug}" did not load`);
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
          index: true,
          loader: () => {
            const target = pickRandom(registry.published, readLastSeen());
            const to = target ? `/${target.slug}` : '/archive';
            return rendered ? redirect(to) : replace(to);
          },
        },
        {
          id: 'experiment',
          path: ':slug',
          loader: async ({ params }): Promise<ExperimentData> => {
            const experiment = find(registry, params.slug);
            return {
              experiment,
              Component: await importComponent(experiment),
              controls: getControlState(registry.published, experiment),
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
