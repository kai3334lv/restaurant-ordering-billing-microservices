// The list of web addresses and the screen each one opens. To add a screen, add it here.

import type { RouteObject } from 'react-router';
import { Spinner } from '../design-system';
import { NotFoundPage } from './NotFoundPage';
import { RouteError } from './RouteError';
import { StartPage } from './StartPage';

// Each interface is loaded only when opened, so a customer's phone never downloads the others.
// This saves data; it does not protect anything. The backend must enforce every permission.
const customer = () => import('../features/customer/customerPages');

const screens: RouteObject[] = [
  {
    // The customer pages share one frame, which checks the table code first.
    path: 't/:tableToken',
    lazy: async () => ({ Component: (await customer()).CustomerScreen }),
    children: [
      { index: true, lazy: async () => ({ Component: (await customer()).MenuPage }) },
      { path: 'dish/:itemId', lazy: async () => ({ Component: (await customer()).DishPage }) },
      { path: 'cart', lazy: async () => ({ Component: (await customer()).CartPage }) },
      { path: 'checkout', lazy: async () => ({ Component: (await customer()).CheckoutPage }) },
      { path: 'orders', lazy: async () => ({ Component: (await customer()).VisitPage }) },
      { path: 'orders/:orderId', lazy: async () => ({ Component: (await customer()).OrderPage }) },
      { path: 'bills/:billId', lazy: async () => ({ Component: (await customer()).BillPage }) },
      { path: 'sign-in', lazy: async () => ({ Component: (await customer()).SignInPage }) },
    ],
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
    // The owner's own phone: live orders and Accept. It installs as an app.
    path: 'phone',
    lazy: async () => ({
      Component: (await import('../features/owner/PhoneScreen')).PhoneScreen,
    }),
  },
  {
    // Whoever runs the service: adds restaurants and switches them off.
    path: 'admin',
    lazy: async () => ({
      Component: (await import('../features/admin/AdminScreen')).AdminScreen,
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
