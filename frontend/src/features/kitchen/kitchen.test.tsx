// The kitchen screen against the mock backend, then its rules one by one.

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { signInEverywhere } from '../../mocks/mockStaff';
import { kitchenRequest, UNDO_MS } from '../../mocks/mockKitchen';
import { currentMenu } from '../../mocks/mockMenu';
import { acceptOrder, createOrder, quote } from '../../mocks/mockOrders';
import { ownerRequest } from '../../mocks/mockOwner';
import { changeState, readState } from '../../mocks/mockStore';

afterEach(() => overrideTransport(null));

/** A customer at table T04 orders two Gulab Jamun. */
function customerOrders() {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 2, optionIds: [], note: 'Warm, please' }];
  const visit = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  const order = createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body))!;
  // The owner has accepted it, so that the kitchen has it.
  acceptOrder(order.id);
  return order;
}

const stored = () => readState().orders[0]!;
const send = (path: string, body: object = {}, method = 'POST') =>
  kitchenRequest(method, path, JSON.stringify(body));
const move = (to: string, extra: object = {}) =>
  send(`orders/${stored().id}/status`, { to, expectedVersion: stored().version, ...extra });
const refusal = (code: string) => expect.objectContaining({ code });

function open(path = '/kitchen') {
  signInEverywhere();
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const column = (name: string) => screen.getByRole('region', { name });

describe('the kitchen screen', () => {
  it('takes an order from new to served, without showing any price', async () => {
    customerOrders();
    const user = userEvent.setup();
    open();

    const accept = await button('Accept order 101');
    expect(within(column('New')).getByText('Note: Warm, please')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('₹');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Ready in' }), '20');
    await user.click(accept);
    await user.click(await button('Start cooking, order 101'));
    expect(within(column('Cooking')).getByText('Ready in 20 min')).toBeInTheDocument();
    await user.click(await button('Ready, order 101'));
    await user.click(await button('Served, order 101'));

    expect(await screen.findByText('Done (1)')).toBeInTheDocument();
    expect(stored().status).toBe('SERVED');
  });

  it('takes back a wrong tap', async () => {
    customerOrders();
    const user = userEvent.setup();
    open();
    await user.click(await button('Accept order 101'));
    await user.click(await button('Undo, order 101'));
    expect(await button('Accept order 101')).toBeInTheDocument();
    expect(stored()).toMatchObject({ status: 'PLACED', estimatedReadyAt: null });
  });

  it('rejects with a reason that the customer is told', async () => {
    customerOrders();
    const user = userEvent.setup();
    open();
    await user.click(await button('Reject order 101'));
    await user.click(screen.getByRole('radio', { name: 'The kitchen is too busy right now.' }));
    await user.click(screen.getByRole('button', { name: 'Reject it' }));
    await waitFor(() => expect(stored().status).toBe('REJECTED'));
    expect(stored().statusReason).toBe('The kitchen is too busy right now.');
  });

  it('shows a "Hurry Up" until the kitchen has seen it', async () => {
    const order = customerOrders();
    ownerRequest('POST', `orders/${order.id}/hurry`, '{}');
    const user = userEvent.setup();
    open();
    await user.click(await button('Got it, order 101'));
    await waitFor(() => expect(screen.queryByText('⚠ Hurry Up')).not.toBeInTheDocument());
    expect(ownerRequest('GET', 'orders', '{}').data).toMatchObject({
      orders: [{ hurrySeen: true, status: 'PLACED' }],
    });
  });

  it('marks a dish sold out for customers', async () => {
    const user = userEvent.setup();
    open('/kitchen?tab=Dishes');
    const dish = () => currentMenu().items.find((item) => item.id === 'gulab-jamun')!;
    const toggle = await screen.findByRole('switch', { name: 'Gulab Jamun is available' });
    await user.click(toggle);
    await waitFor(() => expect(dish().available).toBe(false));
    await waitFor(() => expect(toggle).not.toBeChecked());
    await user.click(toggle);
    await waitFor(() => expect(dish().available).toBe(true));
  });
});

describe('kitchen rules in the mock backend', () => {
  it('allows only the next step', () => {
    customerOrders();
    expect(() => move('READY')).toThrow(refusal('INVALID_TRANSITION'));
    expect(() => move('ACCEPTED')).toThrow(refusal('VALIDATION_FAILED'));
    expect(() => move('REJECTED')).toThrow(refusal('VALIDATION_FAILED'));
    move('ACCEPTED', { minutes: 15 });
    expect(() => move('SERVED')).toThrow(refusal('INVALID_TRANSITION'));
  });

  it('refuses a change to an order that has moved on', () => {
    customerOrders();
    const { id, version } = stored();
    move('ACCEPTED', { minutes: 15 });
    expect(() => send(`orders/${id}/status`, { to: 'REJECTED', expectedVersion: version })).toThrow(
      refusal('VERSION_CONFLICT'),
    );
  });

  it('allows undo only for a short while', () => {
    customerOrders();
    move('ACCEPTED', { minutes: 15 });
    changeState((state) => void (state.lastStep[stored().id]!.at -= UNDO_MS));
    expect(() => move('PLACED')).toThrow(refusal('INVALID_TRANSITION'));
  });

  it('gives no undo after a cancellation', () => {
    customerOrders();
    move('ACCEPTED', { minutes: 15 });
    move('CANCELLED', { reason: 'Out of an ingredient.' });
    expect(() => move('ACCEPTED', { minutes: 15 })).toThrow(refusal('INVALID_TRANSITION'));
  });

  it('gives a new ready time', () => {
    customerOrders();
    move('ACCEPTED', { minutes: 10 });
    send(`orders/${stored().id}/eta`, { minutes: 30, expectedVersion: stored().version }, 'PUT');
    const wait = Date.parse(stored().estimatedReadyAt!) - Date.now();
    expect(Math.round(wait / 60_000)).toBe(30);
  });
});
