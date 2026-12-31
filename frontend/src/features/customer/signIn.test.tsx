// The sign-in discount, first on screen and then rule by rule against the mock backend.

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { setGoogleButton } from '../../lib/auth/google';
import * as auth from '../../mocks/mockAuth';
import { collectBill, refundAll } from '../../mocks/mockBills';
import { testControls } from '../../mocks/mockControls';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { cancelOrder, createOrder, quote } from '../../mocks/mockOrders';
import { PretendGoogle } from '../../mocks/PretendGoogle';

afterEach(() => {
  overrideTransport(null);
  setGoogleButton(null);
});

const items = [{ menuItemId: 'gulab-jamun', quantity: 1, optionIds: [], note: '' }];
const PHONE = '9876543210';
const ASHA = 'asha@example.com';
const RAVI = 'ravi@example.com';

const phone = (number = PHONE) => {
  auth.sendCode(number);
  return auth.verifyCode(number, auth.sentCode());
};
const google = (email: string) => auth.google(`sample:${email}`);

let keys = 0;
/** Orders one Gulab Jamun at whatever the price is for this customer. */
function order() {
  keys += 1;
  const visit = { sessionId: 'session-demo', tableLabel: 'T04', acceptingOrders: true };
  const body = JSON.stringify({
    items,
    specialInstructions: '',
    expectedTotal: quote(items).total,
  });
  return createOrder(visit, `key-${keys}`, body)!;
}
const discount = () => quote(items).discounts[0]?.amount ?? 0;

describe('the sign-in discount on screen', () => {
  it('shows to a guest, then comes off the price after both checks', async () => {
    const user = userEvent.setup();
    overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
    setGoogleButton(PretendGoogle);
    const router = createMemoryRouter(routes, { initialEntries: ['/t/demo'] });
    render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    );

    expect(await screen.findByText(/5% discount if signed in/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Sign in' }));

    await user.type(await screen.findByRole('textbox', { name: 'Mobile number' }), PHONE);
    await user.click(screen.getByRole('button', { name: 'Send code' }));
    const code = await screen.findByRole('textbox', { name: /Code sent to/ });
    await user.type(code, '0000');
    await user.click(screen.getByRole('button', { name: 'Check code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not right');

    await user.clear(code);
    await user.type(code, auth.sentCode()!);
    await user.click(screen.getByRole('button', { name: 'Check code' }));
    // The phone alone is not enough the first time.
    expect(await screen.findByText(/Phone ••••••3210 checked/)).toBeInTheDocument();
    expect(discount()).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Use this sample Google account' }));
    expect(await screen.findByText(/You are signed in. 3 of 3/)).toBeInTheDocument();
    expect(discount()).toBe(550);
  });
});

describe('the rules', () => {
  it('takes 5% off the food before tax, for three orders, even on one day', () => {
    phone();
    google(ASHA);
    // ₹110 less 5%, plus 5% sample tax on what is left.
    expect(quote(items)).toMatchObject({ subtotal: 11000, total: 10973 });
    order();
    order();
    order();
    expect(discount()).toBe(0);
    expect(order().total).toBe(11550);
    expect(auth.reward().reward.remaining).toBe(0);
  });

  it('gives a discount back when its order is cancelled or refunded', () => {
    phone();
    google(ASHA);
    const first = order();
    order();
    order();
    cancelOrder('session-demo', first.id, first.version);
    expect(auth.remaining(ASHA)).toBe(1);

    collectBill('session-demo', first.billId);
    refundAll('session-demo', first.billId);
    expect(auth.remaining(ASHA)).toBe(3);
  });

  it('stays signed in, and lets a returning customer use either one', () => {
    google(ASHA);
    expect(auth.me().signedIn).toBe(false);
    phone();
    expect(auth.me().signedIn).toBe(true);

    auth.logout();
    expect(phone().signedIn).toBe(true);
    auth.logout();
    expect(google(ASHA).signedIn).toBe(true);
  });

  it('will not move a number to another Google account within a year', () => {
    phone();
    google(ASHA);
    order();
    auth.logout();
    google(RAVI);
    expect(() => phone()).toThrow(expect.objectContaining({ code: 'IDENTITY_IN_USE' }));
  });

  it('moves it after a year, with three new discounts for the new account only', () => {
    phone();
    google(ASHA);
    order();
    order();
    order();
    auth.logout();
    testControls.aYearPasses();

    // The SMS code alone is no longer enough.
    expect(phone()).toMatchObject({ signedIn: false, needsGoogle: true });
    expect(google(RAVI).signedIn).toBe(true);
    expect(auth.remaining(RAVI)).toBe(3);

    // The old account keeps what it used, and needs another number before it can sign in again.
    auth.logout();
    expect(google(ASHA).signedIn).toBe(false);
    phone('9000000001');
    expect(auth.remaining(ASHA)).toBe(0);
  });
});
