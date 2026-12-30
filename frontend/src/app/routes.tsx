// The list of web addresses and the screen each one opens. To add a screen, add it here.

import type { RouteObject } from 'react-router';
import { Spinner } from '../design-system';
import { NotFoundPage } from './NotFoundPage';
import { RouteError } from './RouteError';
import { StartPage } from './StartPage';

// Each interface is loaded only when opened, so a customer's phone never downloads the others.
// This saves data; it does not protect anything. The backend must enforce every permission.
const screens: RouteObject[] = [
  {
    path: 't/:tableToken',
    lazy: async () => ({
      Component: (await import('../features/customer/CustomerScreen')).CustomerScreen,
    }),
  },
  {
    path: 'kitchen',
    lazy: async () => ({
      Component: (await import('../features/kitchen/KitchenScreen')).KitchenScreen,
    }),
  },
  {
    path: 'owner',
    lazy: async () => ({
      Component: (await import('../features/owner/OwnerScreen')).OwnerScreen,
    }),
  },
  {
    path: 'display',
    lazy: async () => ({
      Component: (await import('../features/tv/TvScreen')).TvScreen,
    }),
  },
];

// Extra pages that exist while developing, never on the live site.
const developmentOnly: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        lazy: async () => ({
          Component: (await import('./dev/ComponentPreviewPage')).ComponentPreviewPage,
        }),
      },
    ]
  : [];

export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteError />,
    hydrateFallbackElement: <Spinner />,
    children: [
      { index: true, element: <StartPage /> },
      ...screens,
      ...developmentOnly,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
