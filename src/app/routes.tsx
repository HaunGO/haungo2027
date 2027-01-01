import { data, redirect, replace, type RouteObject } from 'react-router';
import type { Registry } from '../pieces/registry';
import { getControlState, pickRandom } from '../pieces/selection';
import type { Piece } from '../pieces/types';
import type { CollectionData } from '../pages/CollectionPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PieceRoute, InfoRoute, type PieceData, type InfoData } from './PieceRoute';
import { readLastSeen } from './preferences';
import { isReloading } from './recovery';
import { isInfoPath, takeReloadReroll } from './reload';
import { RootLayout } from './RootLayout';
import { PieceError, RootError } from './RouteErrors';

function notFound() {
  return data(null, { status: 404, statusText: 'Not Found' });
}

function find(registry: Registry, slug: string | undefined): Piece {
  const piece = slug === undefined ? undefined : registry.get(slug);
  if (!piece) throw notFound();
  return piece;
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
          path: 'gallery',
          loader: (): CollectionData => ({ pieces: registry.published, collection: 'gallery' }),
          lazy: async () => ({
            Component: (await loaded(import('../pages/CollectionPage'), 'The Gallery'))
              .CollectionPage,
          }),
        },
        {
          path: 'archive',
          loader: (): CollectionData => ({ pieces: registry.all, collection: 'archive' }),
          lazy: async () => ({
            Component: (await loaded(import('../pages/CollectionPage'), 'The Archive'))
              .CollectionPage,
          }),
        },
        {
          path: 'lab',
          loader: (): CollectionData => ({
            pieces: registry.all.filter((piece) => piece.status === 'lab'),
            collection: 'lab',
          }),
          lazy: async () => ({
            Component: (await loaded(import('../pages/CollectionPage'), 'The Lab')).CollectionPage,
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
          path: 'nye-27',
          loader: () => replace('/009'),
        },
        {
          path: 'nye-27/info',
          loader: () => replace('/009/info'),
        },
        {
          index: true,
          loader: () => {
            // Consume a refresh here so the piece `/` chooses is not re-rolled again.
            takeReloadReroll();
            const target = registry.entry ?? pickRandom(registry.published, readLastSeen());
            const to = target ? `/${target.slug}` : '/gallery';
            return rendered ? redirect(to) : replace(to);
          },
        },
        {
          id: 'piece',
          path: ':slug',
          loader: async ({ params, request }): Promise<PieceData | Response> => {
            const reroll = takeReloadReroll();
            const piece = find(registry, params.slug);
            // Refreshing a piece returns to the entry piece while one is marked.
            // Otherwise it opens a different published piece. Direct links and the
            // info view still open the piece they name.
            if (reroll && !isInfoPath(request, piece.slug)) {
              const entry = registry.entry;
              if (entry) {
                if (piece.slug !== entry.slug) return replace(`/${entry.slug}`);
              } else {
                const target = pickRandom(registry.published, piece.slug);
                if (target && target.slug !== piece.slug) return replace(`/${target.slug}`);
              }
            }
            const module = await loaded(piece.load(), `Piece "${piece.slug}"`);
            return {
              piece,
              Component: module.default,
              controls: getControlState(registry.published, piece, registry.all),
            };
          },
          element: <PieceRoute />,
          errorElement: <PieceError />,
          children: [
            {
              path: 'info',
              loader: async ({ params }): Promise<InfoData> => {
                const piece = find(registry, params.slug);
                return { piece, html: await piece.loadInfo() };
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
