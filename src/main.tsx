import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { installChunkRecovery } from './app/recovery';
import { createRoutes } from './app/routes';
import { registry } from './experiments';
import './styles/index.css';

type Router = ReturnType<typeof createBrowserRouter>;

/**
 * Resolves once the first route's data and module are loaded. Rendering after that keeps the
 * first paint out of a React transition, which would otherwise start a view transition.
 */
function whenInitialized(router: Router): Promise<void> {
  return new Promise((resolve) => {
    if (router.state.initialized) {
      resolve();
      return;
    }
    const unsubscribe = router.subscribe((state) => {
      if (!state.initialized) return;
      unsubscribe();
      resolve();
    });
  });
}

installChunkRecovery();

const router = createBrowserRouter(createRoutes(registry));

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

void whenInitialized(router).then(() => {
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
});
