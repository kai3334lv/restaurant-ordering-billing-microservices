// The TV screen against the mock backend.

import { act, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { displayRequest, TV_READY_MS } from '../../mocks/mockDisplay';
import { announce, openMockEvents } from '../../mocks/mockEvents';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { signInEverywhere } from '../../mocks/mockStaff';
import { kitchenRequest } from '../../mocks/mockKitchen';
import { acceptOrder, createOrder, quote } from '../../mocks/mockOrders';
import { changeState, readState } from '../../mocks/mockStore';
import { PAGE_MS } from './useSlides';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  vi.useRealTimers();
  overrideTransport(null);
});

/** Dishes with no choice that has to be made. */
const dishes = ['gulab-jamun', 'dal-makhani', 'palak-paneer', 'spring-rolls', 'lassi'];

/** A table orders the first `count` dishes of the list above. */
function order(table: string, count = 1) {
  const items = dishes.slice(0, count).map((menuItemId) => ({
    menuItemId,
    quantity: 2,
    optionIds: [],
    note: 'Secret note',
  }));
  const visit = { sessionId: 'session-demo', tableLabel: table, acceptingOrders: true };
  const body = { items, specialInstructions: 'Window seat', expectedTotal: quote(items).total };
  const order = createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body))!;
  // The owner has accepted it, so that the kitchen has it.
  acceptOrder(order.id);
  return order;
}

/** The kitchen moves an order to `to`, and the screens are told. */
function move(orderId: string, to: string) {
  const { version } = readState().orders.find((candidate) => candidate.id === orderId)!;
  const change = { to, expectedVersion: version, minutes: 15 };
  kitchenRequest('POST', `orders/${orderId}/status`, JSON.stringify(change));
}

const board = () => displayRequest('GET', 'board', '{}').data;

function open() {
  signInEverywhere();
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch, openEvents: openMockEvents });
  const router = createMemoryRouter(routes, { initialEntries: ['/display'] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

const card = (table: string) =>
  screen.getByRole('listitem', { name: new RegExp(`Table ${table},`) });
const turnPage = () => act(() => vi.advanceTimersByTimeAsync(PAGE_MS));

describe('the TV screen', () => {
  it('shows table, status and dishes, but no price or note', async () => {
    order('T04', 5);
    open();
    expect(await screen.findByText('Received')).toBeInTheDocument();
    expect(within(card('T04')).getByText('2 × Gulab Jamun')).toBeInTheDocument();
    expect(within(card('T04')).getByText('+2 more')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('₹');
    expect(document.body).not.toHaveTextContent('Secret note');
    expect(document.body).not.toHaveTextContent('Window seat');
    expect(JSON.stringify(board())).not.toMatch(/price|total|note|session/i);
  });

  it('turns over nine at a time', async () => {
    for (let table = 1; table <= 11; table += 1) order(`T${table}`);
    open();
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(9);

    await turnPage();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);

    await turnPage();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  });

  it.each([
    [9, 1],
    [19, 3],
    [31, 4],
  ])('shows all of %i orders over %i pages', async (orders, pages) => {
    for (let table = 1; table <= orders; table += 1) order(`T${table}`);
    open();
    await screen.findByRole('heading', { name: 'Table T1' });

    const seen: (string | null)[] = [];
    for (let page = 1; page <= pages; page += 1) {
      seen.push(...screen.getAllByRole('heading', { level: 2 }).map((name) => name.textContent));
      if (pages > 1) expect(screen.getByText(`Page ${page} of ${pages}`)).toBeInTheDocument();
      else expect(screen.queryByText(/^Page /)).not.toBeInTheDocument();
      await turnPage();
    }
    expect(seen).toEqual(Array.from({ length: orders }, (_, index) => `Table T${index + 1}`));
  });

  it('changes a status at once, and drops a served order when the page turns', async () => {
    const first = order('T01');
    order('T02');
    open();
    await screen.findByRole('heading', { name: 'Table T01' });

    act(() => move(first.id, 'ACCEPTED'));
    expect(await within(card('T01')).findByText('Accepted')).toBeInTheDocument();
    expect(within(card('T01')).getByText('About 15 min')).toBeInTheDocument();

    act(() => {
      move(first.id, 'PREPARING');
      move(first.id, 'READY');
      move(first.id, 'SERVED');
      announce({ type: 'menu.updated' });
    });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(card('T01')).toBeInTheDocument();

    await turnPage();
    expect(screen.queryByRole('heading', { name: 'Table T01' })).not.toBeInTheDocument();
    expect(card('T02')).toBeInTheDocument();
  });

  it('does not keep a ready order for ever', () => {
    const { id } = order('T01');
    move(id, 'ACCEPTED');
    move(id, 'PREPARING');
    move(id, 'READY');
    expect(board()).toMatchObject({ orders: [{ status: 'READY' }] });
    changeState((state) => void (state.readyAt[id]! -= TV_READY_MS));
    expect(board()).toEqual({ orders: [] });
  });
});
