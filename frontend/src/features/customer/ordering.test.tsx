// Ordering from start to finish, and the ways it can go wrong, against the mock backend.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { testControls } from '../../mocks/mockControls';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { readState } from '../../mocks/mockStore';

function open(path: string, fetchFn: typeof fetch = mockFetch) {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

afterEach(() => overrideTransport(null));

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const link = (name: string | RegExp) => screen.findByRole('link', { name });
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });

async function openDish(user: UserEvent, name: string) {
  // A featured or popular dish is listed twice.
  const [first] = await screen.findAllByRole('link', { name });
  await user.click(first!);
  await heading(name);
}

/** Adds a mild Paneer Tikka (₹220) and goes to checkout. */
async function goToCheckout(user: UserEvent) {
  await openDish(user, 'Paneer Tikka');
  await user.click(screen.getByRole('radio', { name: 'Mild' }));
  await user.click(screen.getByRole('button', { name: 'Add to cart' }));
  await user.click(await link('View cart · 1 item'));
  await user.click(await link('Go to checkout'));
  await screen.findByText('₹231.00');
  // The button is enabled once the price has been checked again.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled());
}

const placeOrder = async (user: UserEvent) => user.click(await button('Place order'));

/** A request that creates an order, as opposed to one that lists them. */
const isOrderPost = (url: Parameters<typeof fetch>[0], init?: RequestInit) =>
  init?.method === 'POST' && String(url).endsWith('/orders');

const orderPosts = (spy: ReturnType<typeof vi.fn<typeof fetch>>) =>
  spy.mock.calls.filter(([url, init]) => isOrderPost(url, init));

describe('ordering', () => {
  it('requires the mandatory choices, then orders with the backend total', async () => {
    const user = userEvent.setup();
    open('/t/demo');
    await user.click(await screen.findByRole('switch', { name: 'Non-veg dishes' }));
    await openDish(user, 'Chicken Biryani');

    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(screen.getByText('Choose a portion.')).toBeInTheDocument();
    expect(screen.getByText('Choose a spice level.')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Large/ }));
    await user.click(screen.getByRole('radio', { name: 'Hot' }));
    await user.click(screen.getByRole('checkbox', { name: /Extra raita/ }));
    await user.type(screen.getByRole('textbox', { name: /Note for the kitchen/ }), 'No coriander');
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));

    await user.click(await link('View cart · 1 item'));
    // 290 + 80 + 40 = 410, plus the sample tax of 5%.
    expect(await screen.findByText('₹430.50')).toBeInTheDocument();
    expect(screen.getByText('Note: No coriander')).toBeInTheDocument();

    await user.click(await link('Go to checkout'));
    await user.type(await screen.findByRole('textbox', { name: /Special instructions/ }), 'Quick');
    await placeOrder(user);

    expect(await heading('Order 101')).toBeInTheDocument();
    expect(screen.getByText('Waiting for the restaurant to accept')).toBeInTheDocument();
    expect(screen.getByText('Instructions: Quick')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Back to the menu' }));
    await heading('Welcome to Sample Kitchen');
    expect(screen.queryByRole('link', { name: /View cart/ })).not.toBeInTheDocument();
  });

  it('allows no more add-ons than the group permits, and none that are sold out', async () => {
    const user = userEvent.setup();
    open('/t/demo/dish/chicken-biryani');

    await user.click(await screen.findByRole('checkbox', { name: /Extra raita/ }));
    await user.click(screen.getByRole('checkbox', { name: /Fried onions/ }));

    expect(screen.getByRole('checkbox', { name: /Papad/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Extra gravy/ })).toBeDisabled();
  });

  it('keeps the cart when the page is loaded again', async () => {
    const user = userEvent.setup();
    const first = open('/t/demo');
    await goToCheckout(user);
    first.unmount();

    open('/t/demo/cart');
    expect(await heading('Paneer Tikka')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'One more Paneer Tikka' }));
    expect(await screen.findByText('₹462.00')).toBeInTheDocument();
  });

  it('plays a chime when the order arrives, and none when it does not', async () => {
    const user = userEvent.setup();
    const notes: number[] = [];
    // The browser used in tests has no sound, so this one records what it was asked to play.
    const silent = { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
    vi.stubGlobal(
      'AudioContext',
      class {
        currentTime = 0;
        destination = {};
        resume = () => Promise.resolve();
        createGain = () => ({ gain: silent, connect: (next: unknown) => next });
        createOscillator = () => {
          const tone = {
            frequency: { value: 0 },
            connect: (next: unknown) => next,
            start: () => void notes.push(tone.frequency.value),
            stop: () => {},
          };
          return tone;
        };
      },
    );
    let down = true;
    open('/t/demo', async (input, init) =>
      down && isOrderPost(input, init)
        ? new Response('{}', { status: 500 })
        : mockFetch(input, init),
    );
    await goToCheckout(user);

    await placeOrder(user);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(notes).toEqual([]);

    down = false;
    await placeOrder(user);
    await heading('Order 101');
    // Three bell notes, each with its fainter octave.
    expect(notes).toEqual([783.99, 1567.98, 1046.5, 2093, 1318.51, 2637.02]);
    vi.unstubAllGlobals();
  });

  it('creates one order when the button is tapped twice', async () => {
    const user = userEvent.setup();
    const spy = vi.fn<typeof fetch>(mockFetch);
    open('/t/demo', spy);
    await goToCheckout(user);

    await user.dblClick(await button('Place order'));

    await heading('Order 101');
    expect(orderPosts(spy)).toHaveLength(1);
    expect(readState().orders).toHaveLength(1);
  });

  it('creates one order when the reply to the first try is lost', async () => {
    const user = userEvent.setup();
    let lose = true;
    const unreliable = vi.fn<typeof fetch>(async (input, init) => {
      const response = await mockFetch(input, init);
      if (lose && isOrderPost(input, init)) {
        lose = false;
        throw new TypeError('connection lost');
      }
      return response;
    });
    open('/t/demo', unreliable);
    await goToCheckout(user);

    await placeOrder(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('it will not be ordered twice');
    await placeOrder(user);

    expect(await heading('Order 101')).toBeInTheDocument();
    expect(orderPosts(unreliable)).toHaveLength(2);
    expect(readState().orders).toHaveLength(1);
  });

  it('asks the customer to confirm a changed price', async () => {
    const user = userEvent.setup();
    open('/t/demo');
    await goToCheckout(user);
    testControls.raisePrices();

    await placeOrder(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Prices have changed');
    expect(screen.getByText('₹241.50')).toBeInTheDocument();
    expect(readState().orders).toHaveLength(0);

    await placeOrder(user);
    expect(await heading('Order 101')).toBeInTheDocument();
  });

  it('returns to the cart when a dish has sold out', async () => {
    const user = userEvent.setup();
    open('/t/demo');
    await goToCheckout(user);
    testControls.sellOutPaneerTikka();

    await placeOrder(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was ordered');
    expect(await screen.findByText(/No longer available/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to checkout' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Remove Paneer Tikka' }));
    expect(await heading('Your cart is empty')).toBeInTheDocument();
  });

  it('cannot add to the cart while the restaurant is closed', async () => {
    open('/t/demo-closed/dish/dal-makhani');
    expect(await button('Add to cart')).toBeDisabled();
  });
});
