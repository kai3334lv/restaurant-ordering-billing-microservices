// Giving back part of a bill: how much, why, and never twice.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { collectBill, findBill, flagRefund, listBills, refund } from '../../mocks/mockBills';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { createOrder, quote } from '../../mocks/mockOrders';
import { ownerRequest } from '../../mocks/mockOwner';
import { salesReport } from '../../mocks/mockSales';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readState } from '../../mocks/mockStore';

const BILL = 'bill-session-demo-1';

/** Two Gulab Jamun at table T04, paid: ₹220 plus 5% tax is ₹231. */
function paidBill() {
  const items = [{ menuItemId: 'gulab-jamun', quantity: 2, optionIds: [], note: '' }];
  const visit = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
  createOrder(visit, 'order-key', JSON.stringify(body));
  collectBill('session-demo', BILL);
}

const theBill = () => findBill('session-demo', BILL);
const given = () => theBill().refunds.map((one) => one.amount);

/** `failure` stands in for the connection dropping after the server has done the work. */
function open(failure?: { dropReply: boolean }) {
  signInEverywhere();
  const fetchFn: typeof fetch = async (input, init) => {
    const reply = await mockFetch(input, init);
    const address = input instanceof Request ? input.url : input.toString();
    if (failure?.dropReply && address.endsWith('/refund')) throw new TypeError('dropped');
    return reply;
  };
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn });
  const router = createMemoryRouter(routes, { initialEntries: ['/owner?tab=Money'] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

afterEach(() => overrideTransport(null));

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const amount = () => screen.getByRole('textbox', { name: 'Amount in rupees' });
const reason = () => screen.getByRole('textbox', { name: 'Reason' });

describe('partial refunds', () => {
  it('gives back part of a bill with a reason, then the rest', async () => {
    const user = userEvent.setup();
    paidBill();
    open();

    await user.click(await button(/^Refund table T04/));
    await user.clear(amount());
    await user.type(amount(), '50');
    await user.type(reason(), 'Cold food');
    await user.click(screen.getByRole('button', { name: 'Refund ₹50.00' }));

    expect(await screen.findByText('Partly refunded')).toBeInTheDocument();
    expect(screen.getByText('Refunded ₹50.00: Cold food')).toBeInTheDocument();
    expect(salesReport().received).toBe(18100);

    // Only what is left can still be given back.
    await user.click(await button(/^Refund table T04/));
    expect(amount()).toHaveValue('181.00');
    await user.type(reason(), 'Sorry');
    await user.click(screen.getByRole('button', { name: 'Refund ₹181.00' }));

    expect(await screen.findByText('Refunded')).toBeInTheDocument();
    expect(given()).toEqual([5000, 18100]);
    expect(screen.queryByRole('button', { name: /^Refund table/ })).not.toBeInTheDocument();
  });

  it('asks for a reason and refuses more than is left', async () => {
    const user = userEvent.setup();
    paidBill();
    open();

    await user.click(await button(/^Refund table T04/));
    await user.clear(amount());
    await user.type(amount(), '231.01');
    await user.click(screen.getByRole('button', { name: 'Refund ₹231.01' }));

    expect(screen.getByText('Type an amount up to ₹231.00.')).toBeInTheDocument();
    expect(screen.getByText('Say why, in a few words.')).toBeInTheDocument();
    expect(given()).toEqual([]);
  });

  it('does not pay twice when the reply is lost and the button is pressed again', async () => {
    const user = userEvent.setup();
    paidBill();
    const connection = { dropReply: true };
    open(connection);

    await user.click(await button(/^Refund table T04/));
    await user.clear(amount());
    await user.type(amount(), '50');
    await user.type(reason(), 'Cold food');
    await user.click(screen.getByRole('button', { name: 'Refund ₹50.00' }));
    expect(await screen.findByText(/it will not be paid twice/)).toBeInTheDocument();

    connection.dropReply = false;
    await user.click(screen.getByRole('button', { name: 'Refund ₹50.00' }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Reason' })).toBeNull());
    expect(given()).toEqual([5000]);
  });

  it('remembers an unconfirmed refund even after another one is tried', async () => {
    const user = userEvent.setup();
    paidBill();
    const connection = { dropReply: true };
    open(connection);
    await user.click(await button(/^Refund table T04/));
    await user.type(reason(), 'Cold food');

    const refundOf = async (rupees: string) => {
      await user.clear(amount());
      await user.type(amount(), rupees);
      await user.click(screen.getByRole('button', { name: `Refund ₹${rupees}.00` }));
    };
    await refundOf('50');
    await waitFor(() => expect(screen.getByText('Refunded ₹50.00: Cold food')).toBeInTheDocument());
    await refundOf('10');
    await waitFor(() => expect(screen.getByText('Refunded ₹10.00: Cold food')).toBeInTheDocument());

    // Back to the first amount: it has been paid, and must not be paid again.
    connection.dropReply = false;
    await refundOf('50');
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Reason' })).toBeNull());
    expect(given()).toEqual([5000, 1000]);
  });

  it('gives back exactly what a cancelled order is owed', async () => {
    const user = userEvent.setup();
    paidBill();
    flagRefund('session-demo', BILL, readState().orders[0]!.id, 23100);
    open();

    await user.click(await button(/^Refund table T04/));
    expect(amount()).toHaveAttribute('readonly');
    await user.click(screen.getByRole('button', { name: 'Refund ₹231.00' }));

    expect(await screen.findByText('Refunded ₹231.00: Order cancelled.')).toBeInTheDocument();
  });

  it('refuses a stale bill, and keeps the reason from the customer', () => {
    paidBill();
    const ask = (body: object, key: string) =>
      ownerRequest('POST', `bills/${BILL}/refund`, JSON.stringify(body), key);
    const first = { amount: 100, reason: 'Cold food', expectedVersion: theBill().version };
    ask(first, 'one');

    expect(() => ask({ ...first, reason: 'Again' }, 'two')).toThrow();
    expect(() => refund('session-demo', BILL, first, null)).toThrow();
    expect(given()).toEqual([100]);
    expect(JSON.stringify(listBills('session-demo'))).not.toContain('Cold food');
  });
});
