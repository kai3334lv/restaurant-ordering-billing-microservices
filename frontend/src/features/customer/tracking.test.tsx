// Following an order, live updates and cancelling, against the mock backend.

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport, type EventStream } from '../../lib/api';
import { placeOrder } from '../../lib/api/customer';
import { testControls } from '../../mocks/mockControls';
import { openMockEvents } from '../../mocks/mockEvents';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { visitAlreadyConfirmed } from '../../mocks/mockOrders';
import { readState } from '../../mocks/mockStore';

interface Options {
  fetchFn?: typeof fetch;
  openEvents?: (url: string) => EventStream;
}

/** Places one order (Gulab Jamun) for the demo table, then opens the given page. */
async function openWithOrder(path: string, options: Options = {}) {
  const { fetchFn = mockFetch, openEvents = openMockEvents } = options;
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn, openEvents });
  visitAlreadyConfirmed();
  await placeOrder(
    'session-demo',
    {
      items: [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }],
      specialInstructions: '',
      expectedTotal: 11550,
    },
    'test-key',
  );
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

const ORDER = '/t/demo/orders/order-101';

afterEach(() => overrideTransport(null));

const kitchen = (action: () => string) => act(() => void action());
const status = (text: string) =>
  waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(text));
const currentStep = () =>
  within(screen.getByRole('list', { name: 'Order progress' })).getByRole('listitem', {
    current: 'step',
  });

describe('order tracking', () => {
  it('follows the kitchen without reloading the page', async () => {
    await openWithOrder(ORDER);
    await screen.findByRole('button', { name: 'Cancel order' });
    expect(currentStep()).toHaveTextContent('Order placed');

    kitchen(testControls.kitchenMovesOn);
    await status('Accepted by the kitchen');
    expect(screen.getByText(/Expected to be ready around/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();

    kitchen(testControls.kitchenMovesOn);
    await status('Being prepared');
    expect(currentStep()).toHaveTextContent('Preparing');
  });

  it('explains a rejected order', async () => {
    await openWithOrder(ORDER);
    await screen.findByRole('button', { name: 'Cancel order' });

    kitchen(testControls.kitchenRejects);

    await status('Not accepted by the kitchen');
    expect(screen.getByText('The kitchen is out of an ingredient.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Order progress' })).not.toBeInTheDocument();
  });

  it('shows the order on the menu, with a way back to it', async () => {
    await openWithOrder('/t/demo');
    const orders = await screen.findByRole('region', { name: 'Your orders' });
    expect(orders).toHaveTextContent('Order 101');

    await userEvent.click(within(orders).getByRole('link', { name: 'Track order 101' }));
    expect(await screen.findByRole('heading', { name: 'Order 101' })).toBeInTheDocument();
  });

  it('says when live updates are not arriving', async () => {
    const broken = (): EventStream => {
      const stream: EventStream = {
        readyState: 0,
        onopen: null,
        onmessage: null,
        onerror: null,
        close: () => {},
      };
      queueMicrotask(() => stream.onerror?.());
      return stream;
    };
    await openWithOrder(ORDER, { openEvents: broken });
    expect(await screen.findByText(/Live updates are paused/)).toBeInTheDocument();
  });
});

describe('cancelling', () => {
  const openDialog = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    return screen.getByRole('dialog');
  };

  it('cancels an order the kitchen has not accepted', async () => {
    await openWithOrder(ORDER);
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel it' }));

    await status('Cancelled');
    expect(readState().orders[0]!.status).toBe('CANCELLED');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('cannot cancel once the kitchen accepts while the pop-up is open', async () => {
    await openWithOrder(ORDER);
    const dialog = await openDialog();

    kitchen(testControls.kitchenMovesOn);

    await waitFor(() => expect(dialog).toHaveTextContent('cannot be cancelled here'));
    expect(within(dialog).queryByRole('button', { name: 'Yes, cancel it' })).toBeNull();
  });

  it('shows a failure inside the pop-up', async () => {
    await openWithOrder(ORDER, {
      fetchFn: async (input, init) => {
        if (String(input).endsWith('/cancel')) throw new TypeError('connection lost');
        return mockFetch(input, init);
      },
    });
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel it' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('could not confirm');
  });
});
