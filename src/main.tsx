import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { installChunkRecovery } from './app/recovery';
import { createRoutes } from './app/routes';
import { registry } from './experiments';
import './styles/index.css';

installChunkRecovery();

const router = createBrowserRouter(createRoutes(registry));

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
