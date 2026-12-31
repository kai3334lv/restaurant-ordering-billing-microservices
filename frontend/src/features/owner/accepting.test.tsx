// Every order is accepted on the dashboard, and only there: until then the kitchen and the TV hear
// nothing of it. Then it arrives already accepted, with the usual cooking time.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { displayRequest } from '../../mocks/mockDisplay';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { kitchenRequest } from '../../mocks/mockKitchen';
import { acceptOrder, cancelOrder, createOrder, quote } from '../../mocks/mockOrders';
import { ownerRequest } from '../../mocks/mockOwner';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readState, STORAGE_KEY } from '../../mocks/mockStore';

afterEach(() => overrideTransport(null));

/** A phone at table T04 orders one Gulab Jamun. */
function order() {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }];
  const visit = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  return createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body))!;
}

type Listed = { orders: { id: string }[] };
const ids = (reply: unknown) => (reply as Listed).orders.map((entry) => entry.id);
const inKitchen = () => ids(kitchenRequest('GET', 'orders', '{}').data);
const onTv = () => ids(displayRequest('GET', 'board', '{}').data);
const refusal = (code: string) => expect.objectContaining({ code });

describe('accepting an order', () => {
  it('keeps every order from the kitchen and the TV until it is accepted', () => {
    const first = order();
    expect(first).toMatchObject({ status: 'PLACED', estimatedReadyAt: null });
    expect(inKitchen()).toEqual([]);
    expect(onTv()).toEqual([]);
    // Not even a kitchen screen that guesses the order's number can take it.
    const start = { to: 'PREPARING', expectedVersion: 1 };
    expect(() =>
      kitchenRequest('POST', `orders/${first.id}/status`, JSON.stringify(start)),
    ).toThrow(refusal('NOT_FOUND'));

    acceptOrder(first.id);
    expect(inKitchen()).toEqual([first.id]);
    expect(onTv()).toEqual([first.id]);

    // The next one from the same phone waits too.
    const second = order();
    expect(inKitchen()).toEqual([first.id]);
    acceptOrder(second.id);
    expect(inKitchen()).toEqual([first.id, second.id]);
  });

  it('never sends a cancelled order on', () => {
    const first = order();
    cancelOrder('session-demo', first.id, first.version);

    expect(() => acceptOrder(first.id)).toThrow(refusal('VERSION_CONFLICT'));
    expect(inKitchen()).toEqual([]);
  });

  it('refuses to accept an out-of-date order', () => {
    const first = order();
    const stale = JSON.stringify({ expectedVersion: first.version + 1 });
    expect(() => ownerRequest('POST', `orders/${first.id}/accept`, stale)).toThrow(
      refusal('VERSION_CONFLICT'),
    );
    expect(inKitchen()).toEqual([]);
  });

  it('gives an accepted order the usual cooking time that the owner set', () => {
    const waitInMinutes = () =>
      Math.round((Date.parse(readState().orders.at(-1)!.estimatedReadyAt!) - Date.now()) / 60_000);
    acceptOrder(order().id);
    expect(readState().orders[0]?.status).toBe('ACCEPTED');
    expect(waitInMinutes()).toBe(15);

    const settings = ownerRequest('GET', 'settings', '{}').data as object;
    ownerRequest('PUT', 'settings', JSON.stringify({ ...settings, cookingMinutes: 25 }));
    acceptOrder(order().id);
    expect(waitInMinutes()).toBe(25);
  });

  it('keeps an order turned down before "rejected" was dropped as a cancelled one', () => {
    order();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { orders: object[] };
    saved.orders = saved.orders.map((entry) => ({ ...entry, status: 'REJECTED' }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

    expect(readState().orders[0]?.status).toBe('CANCELLED');
  });

  it('shows the owner the new order, and sends it on with one tap', async () => {
    const first = order();
    signInEverywhere();
    overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
    const router = createMemoryRouter(routes, { initialEntries: ['/owner'] });
    render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    );

    const accept = await screen.findByRole('button', { name: 'Accept order 101' });
    expect(screen.getByRole('button', { name: 'Orders (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hurry Up order 101' })).not.toBeInTheDocument();

    await userEvent.setup().click(accept);
    await waitFor(() => expect(inKitchen()).toEqual([first.id]));
    expect(await screen.findByRole('button', { name: 'Hurry Up order 101' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Orders' })).toBeInTheDocument();
  });
});
