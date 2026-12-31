// The sales report against the mock backend: what counts as a sale, and what the owner sees.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { salesReportSchema } from '../../lib/api/schemas';
import { collectBill, refundAll } from '../../mocks/mockBills';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { createOrder } from '../../mocks/mockOrders';
import { addPastSales, salesReport } from '../../mocks/mockSales';
import { signInEverywhere } from '../../mocks/mockStaff';

const BILL = 'bill-session-demo-1';

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

/** Two Gulab Jamun at table T04: ₹220 plus 5% tax. */
function orderJamun() {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
  signInEverywhere();
  const body = {
    items: [{ menuItemId: 'gulab-jamun', quantity: 2, optionIds: [], note: '' }],
    specialInstructions: '',
    expectedTotal: 23100,
  };
  const table = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  createOrder(table, 'jamun', JSON.stringify(body));
}

afterEach(() => overrideTransport(null));

describe('sales report', () => {
  it('counts a bill once it is paid, and not after it is refunded', () => {
    orderJamun();
    expect(salesReport()).toMatchObject({ received: 0, bills: 0, dishes: [] });

    collectBill('session-demo', BILL);
    const report = salesReportSchema.parse(salesReport());
    expect(report.days).toHaveLength(7);
    expect(report.days[0]).toMatchObject({
      received: 23100,
      bills: 1,
      dishes: [{ name: 'Gulab Jamun', quantity: 2 }],
    });

    refundAll('session-demo', BILL);
    expect(salesReport()).toMatchObject({ received: 0, bills: 0, dishes: [] });
  });

  it('shows the owner each day, with what sold most', async () => {
    orderJamun();
    collectBill('session-demo', BILL);
    open('/owner?tab=Sales');

    const days = await screen.findByRole('list', { name: 'Sales by day' });
    const [today, yesterday] = within(days).getAllByRole('listitem');
    expect(today).toHaveTextContent('Today₹231.00');
    expect(today).toHaveTextContent('1 bill · Gulab Jamun × 2');
    expect(yesterday).toHaveTextContent('Yesterday₹0.00Nothing sold');
    expect(within(days).getAllByRole('listitem')).toHaveLength(7);
  });

  it('adds up earlier days, keeping today apart from them', () => {
    signInEverywhere();
    addPastSales();
    const report = salesReport();

    expect(report.days[0]!.bills).toBe(0);
    expect(report.days.slice(1).every((day) => day.bills > 0)).toBe(true);
    expect(report.bills).toBe(28);
    expect(report.received).toBe(report.days.reduce((sum, day) => sum + day.received, 0));
    expect(report.dishes).toHaveLength(3);
  });

  it('says when there is nothing to report, and lets a manager see it', async () => {
    overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
    open('/owner?tab=Sales');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'manager@example.com');
    await user.type(screen.getByLabelText('Password'), 'sample-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('No sales in the last 7 days')).toBeInTheDocument();
  });
});
