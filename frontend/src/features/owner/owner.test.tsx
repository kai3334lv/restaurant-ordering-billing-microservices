// The owner dashboard against the mock backend, including what the customer then sees.

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { testControls } from '../../mocks/mockControls';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { currentMenu } from '../../mocks/mockMenu';
import { readState } from '../../mocks/mockStore';

function open(path: string) {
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
    open('/owner');

    await user.click(await button('Hurry Up order 101'));
    expect(await screen.findByText(/Hurry Up sent/)).toBeInTheDocument();
    expect(readState().orders[0]?.status).toBe('PLACED');
    expect(screen.queryByRole('button', { name: /accept|prepar|ready|served/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cancel order 101' }));
    await user.click(screen.getByRole('button', { name: 'Cancel order' }));
    expect(await screen.findByText('No open orders')).toBeInTheDocument();
    expect(readState().orders[0]?.statusReason).toBe('Cancelled by the restaurant.');
  });

  it('offers no cancel once the kitchen has accepted', async () => {
    await customerOrders();
    testControls.kitchenMovesOn();
    open('/owner');

    expect(await screen.findByText('Accepted')).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: /^Refund/ }));
    await user.click(screen.getByRole('button', { name: 'Refund' }));
    expect(await screen.findByText('Refunded')).toBeInTheDocument();
  });
});

describe('owner tables and settings', () => {
  it('adds a table whose address opens for customers', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Tables');
    await user.type(await screen.findByRole('textbox', { name: 'New table name' }), 'T05');
    await user.click(screen.getByRole('button', { name: 'Add table' }));
    await screen.findByText('Table T05');

    const token = readState().addedTables[0]!.token;
    const reply = await mockFetch(`${MOCK_BASE_URL}/v1/public/table-sessions`, {
      method: 'POST',
      body: JSON.stringify({ tableToken: token }),
    });
    expect(await reply.json()).toMatchObject({ table: { label: 'T05' } });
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
