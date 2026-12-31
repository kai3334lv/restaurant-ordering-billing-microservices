// Starts the app inside the #root element of index.html.

import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Providers } from './app/Providers';
import { routes } from './app/routes';
import './design-system/styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

async function start(container: HTMLElement) {
  let notice: ReactNode = null;
  // `npm run dev:mock` and `npm run phone` only. A release build drops this block and the whole
  // mocks folder.
  if (import.meta.env.DEV && import.meta.env.MODE === 'mock') {
    const { enableMockBackend, SampleDataBanner } = await import('./mocks');
    enableMockBackend();
    notice = <SampleDataBanner />;
  }

  // The router decides which screen to show from the web address.
  const router = createBrowserRouter(routes);
  createRoot(container).render(
    <StrictMode>
      <Providers>
        {notice}
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  );
}

void start(root);
