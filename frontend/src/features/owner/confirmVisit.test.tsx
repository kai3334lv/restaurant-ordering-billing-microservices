// Staff confirm the first order of a visit: until then the kitchen and the TV hear nothing of it.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { collectBill } from '../../mocks/mockBills';
import { displayRequest } from '../../mocks/mockDisplay';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { kitchenRequest } from '../../mocks/mockKitchen';
import { cancelOrder, confirmVisit, createOrder, quote } from '../../mocks/mockOrders';
import { ownerRequest } from '../../mocks/mockOwner';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readState, STORAGE_KEY } from '../../mocks/mockStore';

afterEach(() => overrideTransport(null));

/** A phone at table T04 orders one Gulab Jamun. */
function order(sessionId = 'session-demo') {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }];
  const visit = { sessionId, tableLabel: 'T04', acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  return createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body))!;
}

type Listed = { orders: { id: string }[] };
const ids = (reply: unknown) => (reply as Listed).orders.map((entry) => entry.id);
const inKitchen = () => ids(kitchenRequest('GET', 'orders', '{}').data);
const onTv = () => ids(displayRequest('GET', 'board', '{}').data);
const refusal = (code: string) => expect.objectContaining({ code });

describe('confirming a visit', () => {
  it('keeps the first order from the kitchen and the TV until staff confirm it', () => {
    const first = order();
    expect(first.needsConfirmation).toBe(true);
    expect(inKitchen()).toEqual([]);
    expect(onTv()).toEqual([]);
    // Not even a kitchen screen that guesses the order's number can accept it.
    const accept = { to: 'ACCEPTED', expectedVersion: 1, minutes: 15 };
    expect(() =>
      kitchenRequest('POST', `orders/${first.id}/status`, JSON.stringify(accept)),
    ).toThrow(refusal('NOT_FOUND'));

    confirmVisit(first.id);
    expect(inKitchen()).toEqual([first.id]);
    expect(onTv()).toEqual([first.id]);
  });

  it('releases all that is waiting, and lets later orders straight through', () => {
    const first = order();
    const second = order();
    confirmVisit(first.id);
    const third = order();

    expect(third.needsConfirmation).toBe(false);
    expect(inKitchen()).toEqual([first.id, second.id, third.id]);
  });

  it('asks again for another phone, and after the bill is paid', () => {
    const first = order();
    confirmVisit(first.id);
    expect(order('session-other').needsConfirmation).toBe(true);

    collectBill('session-demo', first.billId);
    expect(order().needsConfirmation).toBe(true);
  });

  it('does not count an order that was turned down or cancelled', () => {
    const first = order();
    cancelOrder('session-demo', first.id, first.version);

    expect(() => confirmVisit(first.id)).toThrow(refusal('VERSION_CONFLICT'));
    expect(order().needsConfirmation).toBe(true);
    expect(inKitchen()).toEqual([]);
  });

  it('refuses a confirmation of an out-of-date order', () => {
    const first = order();
    const confirm = JSON.stringify({ expectedVersion: first.version + 1 });
    expect(() => ownerRequest('POST', `orders/${first.id}/confirm`, confirm)).toThrow(
      refusal('VERSION_CONFLICT'),
    );
    expect(inKitchen()).toEqual([]);
  });

  it('reads an order saved before confirmation existed as one already confirmed', () => {
    order();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { orders: object[] };
    saved.orders = saved.orders.map((entry) => ({ ...entry, needsConfirmation: undefined }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

    expect(readState().orders[0]?.needsConfirmation).toBe(false);
    expect(inKitchen()).toHaveLength(1);
  });

  it('shows the owner the waiting order, and sends it on with one tap', async () => {
    const first = order();
    signInEverywhere();
    overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
    const router = createMemoryRouter(routes, { initialEntries: ['/owner'] });
    render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    );

    const confirm = await screen.findByRole('button', { name: 'Confirm order 101' });
    expect(screen.getByRole('button', { name: 'Orders (1)' })).toBeInTheDocument();
    expect(screen.getByText('To confirm')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hurry Up order 101' })).not.toBeInTheDocument();

    await userEvent.setup().click(confirm);
    await waitFor(() => expect(inKitchen()).toEqual([first.id]));
    expect(await screen.findByRole('button', { name: 'Hurry Up order 101' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Orders' })).toBeInTheDocument();
  });
});
