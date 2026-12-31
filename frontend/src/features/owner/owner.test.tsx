// The owner dashboard against the mock backend, including what the customer then sees.

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { listBills } from '../../mocks/mockBills';
import { testControls } from '../../mocks/mockControls';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { ownerRequest } from '../../mocks/mockOwner';
import { signInEverywhere } from '../../mocks/mockStaff';
import { currentMenu } from '../../mocks/mockMenu';
import { acceptOrder } from '../../mocks/mockOrders';
import { readState } from '../../mocks/mockStore';
import { scanQr } from '../../test/scanQr';

function open(path: string) {
  signInEverywhere();
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

afterEach(() => overrideTransport(null));

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const onMenu = () => currentMenu().items.map((item) => item.name);

/** Sends a request the way a screen would. */
const send = (path: string, body: unknown, key: string) =>
  mockFetch(`${MOCK_BASE_URL}/v1/public/table-sessions/session-demo/${path}`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Idempotency-Key': key },
  });

/** The owner accepts the first order, as they would on the dashboard. */
const accepted = () => acceptOrder(readState().orders[0]!.id);

/** A customer at table T04 orders one Gulab Jamun: ₹110 plus 5% tax. */
const customerOrders = () =>
  send(
    'orders',
    {
      items: [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }],
      specialInstructions: '',
      expectedTotal: 11550,
    },
    'order-key',
  );

describe('owner menu', () => {
  it('adds a dish that customers then see', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Menu');
    await user.click(await button('Add a dish'));
    await user.click(screen.getByRole('button', { name: 'Save dish' }));
    expect(screen.getByText('Type the name of the dish.')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Masala Dosa');
    await user.type(screen.getByRole('textbox', { name: 'Price in rupees' }), '120.50');
    await user.click(screen.getByRole('button', { name: 'Save dish' }));

    expect(await screen.findByText('Masala Dosa')).toBeInTheDocument();
    expect(currentMenu().items.at(-1)).toMatchObject({ name: 'Masala Dosa', price: 12050 });
  });

  it('adds a dish in a new category', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Menu');
    await user.click(await button('Add a dish'));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Masala Dosa');
    await user.type(screen.getByRole('textbox', { name: 'Price in rupees' }), '120');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Category' }), 'New category…');
    await user.type(screen.getByRole('textbox', { name: 'New category name' }), 'South Indian');
    await user.click(screen.getByRole('button', { name: 'Save dish' }));

    expect(await screen.findByRole('heading', { name: 'South Indian' })).toBeInTheDocument();
  });

  it('takes a dish off today and puts it back', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Menu');
    const today = await screen.findByRole('switch', { name: 'Paneer Tikka on today’s menu' });

    await user.click(today);
    await waitFor(() => expect(today).not.toBeChecked());
    expect(onMenu()).not.toContain('Paneer Tikka');

    await user.click(today);
    await waitFor(() => expect(today).toBeChecked());
    expect(onMenu()).toContain('Paneer Tikka');
  });

  it('changes a price and removes a dish only after asking', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Menu');
    await user.click(await button('Edit Paneer Tikka'));
    const price = screen.getByRole('textbox', { name: 'Price in rupees' });
    await user.clear(price);
    await user.type(price, '265');
    await user.click(screen.getByRole('button', { name: 'Save dish' }));
    expect(await screen.findByText('₹265.00')).toBeInTheDocument();
    // The choices that go with the dish are kept.
    expect(currentMenu().items[0]?.optionGroups).toHaveLength(1);

    await user.click(await button('Remove Paneer Tikka'));
    expect(onMenu()).toContain('Paneer Tikka');
    await user.click(screen.getByRole('button', { name: 'Remove dish' }));
    await waitFor(() => expect(onMenu()).not.toContain('Paneer Tikka'));
  });
});

describe('owner orders and money', () => {
  it('can hurry and cancel an order but cannot move it along', async () => {
    const user = userEvent.setup();
    await customerOrders();
    accepted();
    open('/owner');

    await user.click(await button('Hurry Up order 101'));
    expect(await screen.findByText(/Hurry Up sent/)).toBeInTheDocument();
    expect(readState().orders[0]?.status).toBe('ACCEPTED');
    expect(screen.queryByRole('button', { name: /accept|prepar|ready|served/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cancel order 101' }));
    await user.click(screen.getByRole('button', { name: 'Cancel order' }));
    expect(await screen.findByText('No open orders')).toBeInTheDocument();
    expect(readState().orders[0]?.statusReason).toBe('Cancelled by the restaurant.');
  });

  it('offers no cancel once cooking has started', async () => {
    await customerOrders();
    accepted();
    testControls.kitchenMovesOn();
    open('/owner');

    expect(await screen.findByText('Preparing')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel order 101' })).not.toBeInTheDocument();
  });

  it('marks a bill as paid and refunds it', async () => {
    const user = userEvent.setup();
    await customerOrders();
    open('/owner?tab=Money');
    const toCollect = () => screen.getByText('Still to collect').parentElement!;

    await user.click(await button(/^Mark as paid: table T04/));
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }));
    expect(await screen.findByText('Paid')).toBeInTheDocument();
    expect(within(toCollect()).getByText('₹0.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Refund table T04/ }));
    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Wrong dish');
    await user.click(screen.getByRole('button', { name: 'Refund ₹115.50' }));
    expect(await screen.findByText('Refunded')).toBeInTheDocument();
  });

  const theBill = () => listBills('session-demo').bills[0]!;
  const payments = () => theBill().payments.map(({ method, status }) => `${method} ${status}`);
  const showQr = () => button(/^Show UPI QR for table T04/);

  /** The customer starts a payment from their phone. */
  const customerPays = (method: 'CASH' | 'CARD') =>
    send(`bills/${theBill().id}/payments`, { method, expectedAmount: 11550 }, `pay-${method}`);

  it('shows a UPI QR code at the counter, which is not yet a payment received', async () => {
    const user = userEvent.setup();
    await customerOrders();
    open('/owner?tab=Money');

    await user.click(await showQr());
    const code = await screen.findByRole('img', { name: 'UPI QR code to pay ₹115.50' });
    const path = code.querySelector('path')!.getAttribute('d')!;
    expect(scanQr(code.getAttribute('viewBox')!, path)).toBe('upi://sample-not-a-payment');
    expect(theBill().status).toBe('PENDING');

    // Showing it again is the same payment, not a second one.
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(await showQr());
    await screen.findByRole('img', { name: /UPI QR code/ });
    expect(payments()).toEqual(['UPI PENDING']);

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(await button(/^Mark as paid: table T04/));
    await user.click(screen.getByRole('button', { name: 'Mark as paid' }));
    expect(await screen.findByText('Paid')).toBeInTheDocument();
    expect(payments()).toEqual(['UPI SUCCEEDED']);
    expect(screen.queryByRole('button', { name: /^Show UPI QR/ })).not.toBeInTheDocument();
  });

  it('swaps a waiting cash payment for the QR code', async () => {
    const user = userEvent.setup();
    await customerOrders();
    await customerPays('CASH');
    open('/owner?tab=Money');

    await user.click(await showQr());
    await screen.findByRole('img', { name: /UPI QR code/ });
    expect(payments()).toEqual(['CASH CANCELLED', 'UPI PENDING']);
  });

  it('shows no QR code while a card payment may be going through', async () => {
    await customerOrders();
    await customerPays('CARD');
    open('/owner?tab=Money');

    await button(/^Mark as paid: table T04/);
    expect(screen.queryByRole('button', { name: /^Show UPI QR/ })).not.toBeInTheDocument();
    const refused = await mockFetch(`${MOCK_BASE_URL}/v1/owner/bills/${theBill().id}/upi`, {
      method: 'POST',
    });
    expect(refused.status).toBe(409);
    expect(payments()).toEqual(['CARD PENDING']);
  });
});

describe('owner tables and settings', () => {
  it('adds a table whose address opens for customers', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Tables');
    await user.type(await screen.findByRole('textbox', { name: 'New table name' }), 'T09');
    await user.click(screen.getByRole('button', { name: 'Add table' }));
    await screen.findByText('Table T09');

    const token = readState().addedTables[0]!.token;
    const reply = await mockFetch(`${MOCK_BASE_URL}/v1/public/table-sessions`, {
      method: 'POST',
      body: JSON.stringify({ tableToken: token }),
    });
    expect(await reply.json()).toMatchObject({ table: { label: 'T09' } });
  });

  /** What a camera reads from a QR code on the page. */
  const scan = (name: string) => {
    const code = screen.getByRole('img', { name, hidden: true });
    const path = code.querySelector('path')!.getAttribute('d')!;
    return scanQr(code.getAttribute('viewBox')!, path);
  };
  const addTable = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    await user.type(await screen.findByRole('textbox', { name: 'New table name' }), name);
    await user.click(screen.getByRole('button', { name: 'Add table' }));
    await screen.findByRole('img', { name: `QR code for table ${name}` });
  };
  const scanned = async (address: string) => {
    const reply = await mockFetch(`${MOCK_BASE_URL}/v1/public/table-sessions`, {
      method: 'POST',
      body: JSON.stringify({ tableToken: address.split('/t/')[1] }),
    });
    return reply.status;
  };

  it('gives each table a QR code, and a removed table’s stops working', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Tables');
    await addTable(user, 'T09');
    const address = scan('QR code for table T09')!;
    expect(address).toBe(`${window.location.origin}/t/${readState().addedTables[0]!.token}`);
    expect(await scanned(address)).toBe(200);

    await user.click(screen.getByRole('button', { name: 'Remove table T09' }));
    await user.click(screen.getByRole('button', { name: 'Remove table' }));
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'QR code for table T09' })).not.toBeInTheDocument(),
    );
    expect(await scanned(address)).toBe(404);

    // The same name again is a new code: the old print-out stays dead.
    await addTable(user, 'T09');
    expect(scan('QR code for table T09')).not.toBe(address);
    expect(await scanned(address)).toBe(404);
  });

  it('prints every table’s code, or just one', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    open('/owner?tab=Tables');
    await addTable(user, 'T09');
    const printed = () =>
      screen
        .queryAllByRole('img', { name: /^Printed QR code/, hidden: true })
        .map((code) => code.getAttribute('aria-label'));

    await user.click(screen.getByRole('button', { name: 'Print all QR codes' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(printed()).toHaveLength(9);
    expect(printed()).toContain('Printed QR code for table T09');
    expect(scan('Printed QR code for table T09')).toBe(scan('QR code for table T09'));

    await user.click(screen.getByRole('button', { name: 'Print QR code for table T09' }));
    expect(printed()).toEqual(['Printed QR code for table T09']);
    print.mockRestore();
  });

  it('renames a table without changing its code, and old orders keep the old name', async () => {
    const user = userEvent.setup();
    await customerOrders();
    open('/owner?tab=Tables');

    await user.click(await button('Rename table T04'));
    const name = screen.getByRole('textbox', { name: 'Table name' });
    await user.clear(name);
    await user.type(name, 'Window');
    await user.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Table Window')).toBeInTheDocument();
    expect(scan('QR code for table Window')).toBe(`${window.location.origin}/t/demo`);
    expect(readState().orders[0]?.tableLabel).toBe('T04');

    // Two tables cannot share a name.
    await user.click(screen.getByRole('button', { name: 'Rename table Window' }));
    const again = screen.getByRole('textbox', { name: 'Table name' });
    await user.clear(again);
    await user.type(again, 't01');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText('There is already a table with that name.')).toBeVisible();
    expect(screen.getByText('Table Window')).toBeInTheDocument();
  });

  it('gives a table a new code, and the old one stops working', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Tables');
    await screen.findByRole('img', { name: 'QR code for table T04' });
    const old = scan('QR code for table T04')!;

    await user.click(screen.getByRole('button', { name: 'New code for table T04' }));
    await user.click(screen.getByRole('button', { name: 'Make new code' }));

    await waitFor(() => expect(scan('QR code for table T04')).not.toBe(old));
    expect(await scanned(old)).toBe(404);
    expect(await scanned(scan('QR code for table T04')!)).toBe(200);
  });

  it('shows whether a table is free, in use or needs attention', async () => {
    const status = async () => {
      const view = open('/owner?tab=Tables');
      const row = (await screen.findByText('Table T04')).parentElement!;
      const text = within(row).getByText(/^(Free|In use|Needs attention)$/).textContent;
      view.unmount();
      return text;
    };
    expect(await status()).toBe('Free');

    await customerOrders();
    expect(await status()).toBe('In use');

    // Served, and not paid for.
    accepted();
    testControls.kitchenMovesOn();
    testControls.kitchenMovesOn();
    testControls.kitchenMovesOn();
    expect(await status()).toBe('Needs attention');

    ownerRequest('POST', `bills/${listBills('session-demo').bills[0]!.id}/collect`, '{}');
    expect(await status()).toBe('Free');
  });

  it('keeps a table that still has money to collect', async () => {
    const user = userEvent.setup();
    await customerOrders();
    open('/owner?tab=Tables');
    await user.click(await button('Remove table T04'));
    await user.click(screen.getByRole('button', { name: 'Remove table' }));

    expect(await screen.findByText('This table has a bill that is not paid yet.')).toBeVisible();
    expect(screen.getByText('Table T04')).toBeInTheDocument();
  });

  it('closes the restaurant to new orders and keeps the staff list', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Settings');
    await user.click(await screen.findByRole('switch', { name: 'Taking orders' }));
    expect(await screen.findByText('Not taking orders')).toBeInTheDocument();
    expect((await customerOrders()).status).toBe(409);

    await user.type(await screen.findByRole('textbox', { name: 'New staff member' }), 'Asha');
    await user.click(screen.getByRole('button', { name: 'Add staff member' }));
    expect(await screen.findByText('Asha')).toBeInTheDocument();
  });
});
