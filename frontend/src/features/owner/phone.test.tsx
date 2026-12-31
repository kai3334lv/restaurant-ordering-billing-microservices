// The owner's phone app: live orders to look at, alerts and installing. The browser's notification
// and service worker are replaced, so these tests only check what is asked of them.

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../../../public/phone-sw.js?raw';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { testControls } from '../../mocks/mockControls';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { acceptOrder, createOrder, quote } from '../../mocks/mockOrders';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readState } from '../../mocks/mockStore';

vi.mock('../../shared/orderChime', () => ({ playOrderChime: vi.fn() }));

const showNotification = vi.fn<(title: string, options: NotificationOptions) => Promise<void>>();

/** A browser that can show notifications, and says yes when asked. */
function phoneWith(permission: NotificationPermission) {
  const notification = {
    permission,
    requestPermission: vi.fn(async () => (notification.permission = 'granted')),
  };
  vi.stubGlobal('Notification', notification);
  const registration = { showNotification };
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
}

beforeEach(() => {
  showNotification.mockReset().mockResolvedValue();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  overrideTransport(null);
});

/** A table orders one Gulab Jamun: ₹110 plus 5% tax. */
function order(table = 'T04') {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }];
  const visit = { sessionId: 'session-demo', tableLabel: table, acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body));
}

function open(path = '/phone') {
  signInEverywhere();
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

/** The app loads the orders again every ten seconds. */
const nextLoad = () => act(() => vi.advanceTimersByTimeAsync(10_500));
const person = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const manifest = () => document.querySelector('link[rel="manifest"]')?.getAttribute('href');

describe('the owner’s phone app', () => {
  it('shows each order as it moves along, and cannot change any', async () => {
    order();
    open();
    expect(
      await screen.findByRole('heading', { name: 'Waiting to be accepted (1)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 × Gulab Jamun')).toBeInTheDocument();
    expect(screen.getByText(/₹115\.50/)).toBeInTheDocument();
    // Read only: the buttons are for alerts, sound and signing out, none for an order.
    const buttons = () => screen.getAllByRole('button').map((each) => each.textContent);
    expect(buttons()).toEqual(['🔕 Sound off', 'Sign out']);

    // Accepted on the restaurant's dashboard.
    acceptOrder('order-101');
    await nextLoad();
    expect(screen.getByRole('heading', { name: 'Accepted (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Waiting/ })).not.toBeInTheDocument();
    expect(buttons()).toEqual(['🔕 Sound off', 'Sign out']);
  });

  it('notifies for each new order once, after the owner allows it', async () => {
    phoneWith('default');
    order();
    open();
    await person().click(await button('Allow alerts'));
    expect(await button('Alerts on')).toBeInTheDocument();
    // What was already waiting is on the screen, so it gets no notification.
    expect(showNotification).not.toHaveBeenCalled();

    order('T07');
    await nextLoad();
    await nextLoad();
    expect(showNotification.mock.calls).toEqual([
      ['New order: table T07', expect.objectContaining({ tag: 'order-order-102' })],
    ]);
    expect(JSON.stringify(showNotification.mock.calls)).not.toMatch(/₹|total/i);

    await person().click(await button('Alerts on'));
    order('T08');
    await nextLoad();
    expect(await button('Alerts off')).toBeInTheDocument();
    expect(showNotification).toHaveBeenCalledTimes(1);
  });

  it('says when the phone blocks alerts', async () => {
    phoneWith('denied');
    open();
    expect(await screen.findByText(/Alerts are blocked/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /alerts/i })).not.toBeInTheDocument();
  });

  it('offers to install when the browser does', async () => {
    open();
    await button(/Sound/);
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();

    const prompt = vi.fn(async () => {});
    act(() => {
      const offer = new Event('beforeinstallprompt', { cancelable: true });
      window.dispatchEvent(Object.assign(offer, { prompt }));
    });
    await person().click(await button('Install app'));
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('tells an iPhone how to put it on the home screen', async () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get');
    agent.mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1');
    const app = open();
    expect(await screen.findByText(/tap Share, then “Add to Home Screen”/)).toBeInTheDocument();
    app.unmount();

    // Not once it is there.
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    open();
    await button(/Sound/);
    expect(screen.queryByText(/Add to Home Screen/)).not.toBeInTheDocument();
  });

  it('shows an order placed with the test button, as on a phone that has only the app', async () => {
    open();
    await screen.findByText('No open orders');
    expect(testControls.tableOrders()).toBe('Order 101 placed at table T01.');
    // The next press is the next table.
    expect(testControls.tableOrders()).toBe('Order 102 placed at table T02.');
    await nextLoad();
    expect(screen.getByRole('heading', { name: 'Waiting to be accepted (2)' })).toBeInTheDocument();
  });

  it('is the only page that can be installed, and the dashboard sends no notifications', async () => {
    phoneWith('granted');
    const app = open();
    await button('Alerts on');
    expect(manifest()).toBe('/phone.webmanifest');
    app.unmount();
    await waitFor(() => expect(manifest()).toBeUndefined());

    open('/owner');
    await button(/Sound/);
    expect(manifest()).toBeUndefined();
    expect(screen.queryByRole('button', { name: /alerts|install/i })).not.toBeInTheDocument();
    order();
    await nextLoad();
    expect(showNotification).not.toHaveBeenCalled();
  });
});

describe('the phone app’s service worker', () => {
  type Handler = (event: object) => void;

  function start(windows: { url: string; focus: () => void }[] = []) {
    const handlers = new Map<string, Handler>();
    const self = {
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      skipWaiting: vi.fn(),
      registration: { showNotification },
      clients: { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => {}) },
    };
    new Function('self', worker)(self);
    /** Runs one event and waits for the work it asked the browser to wait for. */
    const send = async (type: string, event: object) => {
      let work: unknown;
      handlers.get(type)!({ ...event, waitUntil: (promise: unknown) => (work = promise) });
      await work;
    };
    return { self, send };
  }

  it('shows the table and order of a pushed message', async () => {
    const { send } = start();
    const message = { orderId: 'order-101', orderNumber: 101, tableLabel: 'T04' };
    await send('push', { data: { json: () => message } });
    expect(showNotification).toHaveBeenCalledWith(
      'New order: table T04',
      expect.objectContaining({
        body: 'Order 101 is waiting to be accepted.',
        tag: 'order-order-101',
      }),
    );
  });

  it('still shows an alert for a message it cannot read', async () => {
    const { send } = start();
    await send('push', { data: null });
    expect(showNotification).toHaveBeenCalledWith('New order', expect.anything());
  });

  it('brings the open app to the front when an alert is tapped, or opens it', async () => {
    const focus = vi.fn();
    const running = start([{ url: 'https://example.test/phone', focus }]);
    await running.send('notificationclick', { notification: { close: vi.fn() } });
    expect(focus).toHaveBeenCalled();
    expect(running.self.clients.openWindow).not.toHaveBeenCalled();

    const closed = start([{ url: 'https://example.test/owner', focus }]);
    await closed.send('notificationclick', { notification: { close: vi.fn() } });
    expect(closed.self.clients.openWindow).toHaveBeenCalledWith('/phone');
  });
});
