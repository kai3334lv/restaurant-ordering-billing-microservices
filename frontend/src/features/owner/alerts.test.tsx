// The dashboard's ring for an order waiting to be confirmed. The sound itself is replaced, so these
// tests only check when it is asked for.

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { createOrder, quote } from '../../mocks/mockOrders';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readState } from '../../mocks/mockStore';
import { playOrderChime } from '../../shared/orderChime';

vi.mock('../../shared/orderChime', () => ({ playOrderChime: vi.fn() }));
const chime = vi.mocked(playOrderChime);

beforeEach(() => {
  chime.mockClear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.useRealTimers();
  overrideTransport(null);
});

/** A phone at table T04 orders one Gulab Jamun, which waits for staff. */
function order() {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }];
  const visit = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  createOrder(visit, `key-${readState().orders.length}`, JSON.stringify(body));
}

function open() {
  signInEverywhere();
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
  const router = createMemoryRouter(routes, { initialEntries: ['/owner?tab=Menu'] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

/** The dashboard loads the orders again every ten seconds. */
const nextLoad = () => act(() => vi.advanceTimersByTimeAsync(10_500));
const tap = async (name: RegExp) =>
  userEvent
    .setup({ advanceTimers: vi.advanceTimersByTime })
    .click(await screen.findByRole('button', { name }));

describe('the alert for a waiting order', () => {
  it('rings twice for a new one, on any tab, and only once for each', async () => {
    open();
    await tap(/Sound off/);
    // Turning it on rings, to show what to listen for.
    expect(chime.mock.calls).toEqual([[2]]);

    order();
    await nextLoad();
    expect(screen.getByRole('button', { name: 'Orders (1)' })).toBeInTheDocument();
    expect(chime.mock.calls).toEqual([[2], [2]]);

    await nextLoad();
    expect(chime).toHaveBeenCalledTimes(2);
  });

  it('stays quiet for what was already waiting, and while it is off', async () => {
    order();
    open();
    expect(await screen.findByRole('button', { name: 'Orders (1)' })).toBeInTheDocument();
    order();
    await nextLoad();
    expect(chime).not.toHaveBeenCalled();
  });
});
