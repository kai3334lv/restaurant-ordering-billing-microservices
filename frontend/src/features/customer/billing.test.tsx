// Bills and payments, and the ways they can go wrong, against the mock backend.

import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport, type EventStream } from '../../lib/api';
import { cancelOrder, placeOrder } from '../../lib/api/customer';
import { paymentSchema } from '../../lib/api/schemas';
import { listBills } from '../../mocks/mockBills';
import { testControls } from '../../mocks/mockControls';
import { openMockEvents } from '../../mocks/mockEvents';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { scanQr } from '../../test/scanQr';

const BILL = '/t/demo/bills/bill-session-demo-1';

function connect(fetchFn: typeof fetch = mockFetch, openEvents = openMockEvents) {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn, openEvents });
}

/** Connects, but no message ever arrives: as when one is lost on the way. */
const silent = (): EventStream => {
  const stream: EventStream = {
    readyState: 1,
    onopen: null,
    onmessage: null,
    onerror: null,
    close: () => {},
  };
  queueMicrotask(() => stream.onopen?.());
  return stream;
};

/** Orders Gulab Jamun (₹110, ₹115.50 with tax) without going through the screens. */
const order = (key: string) =>
  placeOrder(
    'session-demo',
    {
      items: [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }],
      specialInstructions: '',
      expectedTotal: 11550,
    },
    key,
  );

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

async function openBill(fetchFn?: typeof fetch, openEvents?: (url: string) => EventStream) {
  connect(fetchFn, openEvents);
  await order('first');
  open(BILL);
  await screen.findByRole('button', { name: /^Pay / });
}

afterEach(() => overrideTransport(null));

const provider = (action: () => string) => act(() => void action());
const status = (text: string) =>
  waitFor(() => expect(screen.getAllByRole('status')[0]).toHaveTextContent(text));
const pay = (user = userEvent.setup()) => user.click(screen.getByRole('button', { name: /^Pay / }));
const bills = () => listBills('session-demo').bills;
const isPayment = (url: Parameters<typeof fetch>[0]) => String(url).endsWith('/payments');

describe('bill and payment', () => {
  it('puts both orders on one bill', async () => {
    connect();
    await order('first');
    await order('second');
    open(BILL);

    expect(await screen.findByRole('button', { name: 'Pay ₹231.00' })).toBeInTheDocument();
    expect(bills()).toHaveLength(1);
  });

  it('shows a cash payment as paid only once staff confirm it', async () => {
    const user = userEvent.setup();
    await openBill();

    await user.click(screen.getByRole('radio', { name: 'Cash at the counter' }));
    await pay(user);
    expect(await screen.findByText(/at the counter\. A member of staff/)).toBeInTheDocument();
    await status('Waiting for payment to be confirmed');
    expect(screen.queryByRole('region', { name: 'Receipt' })).not.toBeInTheDocument();

    provider(testControls.confirmPayment);

    const receipt = await screen.findByRole('region', { name: 'Receipt' });
    expect(receipt).toHaveTextContent('R-101');
    expect(receipt).toHaveTextContent('Cash at the counter');
    expect(within(receipt).getByRole('link', { name: 'Follow on Instagram' })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
  });

  it('offers the UPI app without treating that as payment', async () => {
    await openBill();
    await pay();

    const link = await screen.findByRole('link', { name: 'Open your UPI app' });
    expect(link).toHaveAttribute('href', 'upi://sample-not-a-payment');
    expect(bills()[0]!.status).toBe('PENDING');

    // The QR code says the same as the button, for paying with another phone.
    const code = screen.getByRole('img', { name: 'UPI QR code to pay ₹115.50' });
    const path = code.querySelector('path')!.getAttribute('d')!;
    expect(scanQr(code.getAttribute('viewBox')!, path)).toBe('upi://sample-not-a-payment');

    // Once the payment ends, the code goes, so that nobody pays it twice.
    provider(testControls.confirmPayment);
    await screen.findByRole('region', { name: 'Receipt' });
    expect(screen.queryByRole('img', { name: /UPI QR code/ })).not.toBeInTheDocument();
  });

  it('lets a failed payment be tried again', async () => {
    await openBill();
    await pay();
    await screen.findByRole('link', { name: 'Open your UPI app' });

    provider(testControls.failPayment);

    expect(await screen.findByText(/did not go through/)).toBeInTheDocument();
    await pay();
    await screen.findByRole('link', { name: 'Open your UPI app' });
    expect(bills()[0]!.payments.map((payment) => payment.status)).toEqual(['FAILED', 'PENDING']);
  });

  it('can stop a waiting payment and choose again', async () => {
    const user = userEvent.setup();
    await openBill();
    await pay(user);
    await user.click(await screen.findByRole('button', { name: 'Choose another way to pay' }));

    await user.click(screen.getByRole('button', { name: 'Yes, stop it' }));

    expect(await screen.findByText(/You stopped the last payment/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Pay / })).toBeInTheDocument();
  });

  it('asks the customer to check an amount that has changed', async () => {
    await openBill(mockFetch, silent);
    // Another order arrives, and the message about it is missed.
    await order('second');

    await pay();

    expect(await screen.findByRole('alert')).toHaveTextContent('The bill has changed');
    expect(await screen.findByRole('button', { name: 'Pay ₹231.00' })).toBeInTheDocument();
    expect(bills()[0]!.payments).toHaveLength(0);
  });

  it('starts one payment when the button is tapped twice', async () => {
    const spy = vi.fn<typeof fetch>(mockFetch);
    await openBill(spy);

    await userEvent.dblClick(screen.getByRole('button', { name: /^Pay / }));

    await screen.findByRole('link', { name: 'Open your UPI app' });
    expect(spy.mock.calls.filter(([url]) => isPayment(url))).toHaveLength(1);
  });

  it('starts one payment when the first reply is lost', async () => {
    let lose = true;
    await openBill(async (input, init) => {
      const response = await mockFetch(input, init);
      if (lose && isPayment(input)) {
        lose = false;
        throw new TypeError('connection lost');
      }
      return response;
    });

    await pay();

    // The bill is reloaded, which shows that the payment did start.
    await screen.findByRole('link', { name: 'Open your UPI app' });
    expect(bills()[0]!.payments).toHaveLength(1);
  });

  it('puts later orders on a new bill once a payment has started', async () => {
    await openBill();
    await pay();
    await screen.findByRole('link', { name: 'Open your UPI app' });

    await act(() => order('second'));

    expect(bills().map((bill) => [bill.total, bill.status])).toEqual([
      [11550, 'PENDING'],
      [11550, 'UNPAID'],
    ]);
  });

  it('shows a refund asked for when a paid order is cancelled', async () => {
    await openBill();
    await pay();
    await screen.findByRole('link', { name: 'Open your UPI app' });
    provider(testControls.confirmPayment);
    await screen.findByRole('region', { name: 'Receipt' });

    await act(() => cancelOrder('session-demo', 'order-101', 1));

    expect(await screen.findByText(/Refund of ₹115\.50: asked for/)).toBeInTheDocument();
  });

  it('lists this visit’s orders and bills', async () => {
    connect();
    await order('first');
    open('/t/demo/orders');

    const list = await screen.findByRole('region', { name: 'Bills' });
    expect(list).toHaveTextContent('Not paid');
    expect(screen.getByRole('link', { name: 'View order 101' })).toBeInTheDocument();
  });

  it('never puts an unsafe payment address on screen', () => {
    const payment = {
      id: 'p',
      method: 'CARD',
      amount: 1,
      status: 'PENDING',
      transactionReference: null,
      expiresAt: null,
      paidAt: null,
    };
    const unsafe = { type: 'REDIRECT', url: 'javascript:alert(1)' };
    expect(paymentSchema.safeParse({ ...payment, nextStep: unsafe }).success).toBe(false);
  });
});
