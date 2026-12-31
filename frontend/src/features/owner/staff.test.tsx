// Staff sign-in and screen pairing against the mock backend: who gets in, and what they may do.

import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { createQueryClient } from '../../app/queryClient';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { SAMPLE_PASSWORD, signInEverywhere } from '../../mocks/mockStaff';
import { readState } from '../../mocks/mockStore';
import { SignIn } from '../../shared/StaffSignIn';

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

/** Sends a request past the screens, as someone poking at the backend would. */
const ask = async (method: string, path: string, body?: object) => {
  const reply = await mockFetch(`${MOCK_BASE_URL}/v1/${path}`, {
    method,
    body: body && JSON.stringify(body),
  });
  const text = await reply.text();
  return { status: reply.status, data: text ? (JSON.parse(text) as Record<string, never>) : null };
};

const signInAs = (email: string) =>
  ask('POST', 'staff/login', { email, password: SAMPLE_PASSWORD });

async function fillIn(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
}

describe('owner sign-in', () => {
  it('shows nothing of the restaurant until the right password is typed', async () => {
    const view = open('/owner');
    const user = await fillIn('owner@example.com', 'wrong');
    expect(await screen.findByText('That email or password is not right.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Dashboard' })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), SAMPLE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await button('Settings')).toBeInTheDocument();
    expect(screen.getByText('Owner · owner@example.com')).toBeInTheDocument();

    // The password is not kept anywhere in the browser.
    expect(JSON.stringify(localStorage)).not.toContain(SAMPLE_PASSWORD);

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByLabelText('Email')).toHaveValue('');
    view.unmount();
    open('/owner');
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  });

  it('forgets the lists left by a sign-in that ran out', async () => {
    overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch });
    const client = createQueryClient();
    client.setQueryData(['owner', 'orders'], 'what the last person saw');
    render(
      <QueryClientProvider client={client}>
        <SignIn />
      </QueryClientProvider>,
    );

    await fillIn('manager@example.com', SAMPLE_PASSWORD);
    await waitFor(() => expect(client.getQueryData(['owner', 'orders'])).toBeUndefined());
  });

  it('gives a manager no settings', async () => {
    open('/owner?tab=Settings');
    await fillIn('manager@example.com', SAMPLE_PASSWORD);
    expect(await button('Money')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('stops guessing after five wrong passwords', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await ask('POST', 'staff/login', { email: 'owner@example.com', password: 'guess' });
    }
    const reply = await signInAs('owner@example.com');
    expect(reply.status).toBe(429);
    expect(readState().staffEmail).toBeNull();
  });
});

describe('what each person may do', () => {
  it('turns away anyone who is not signed in', async () => {
    for (const path of ['owner/orders', 'kitchen/orders', 'display/orders']) {
      expect((await ask('GET', path)).status, path).toBe(401);
    }
  });

  it('does not open the kitchen to the owner', async () => {
    await signInAs('owner@example.com');
    expect((await ask('GET', 'owner/orders')).status).toBe(200);
    expect((await ask('GET', 'kitchen/orders')).status).toBe(401);
  });

  it('refuses a manager refunds, staff, settings and screens', async () => {
    await signInAs('manager@example.com');
    expect((await ask('GET', 'owner/bills')).status).toBe(200);
    expect((await ask('POST', 'owner/bills/bill-1/refund')).status).toBe(403);
    expect((await ask('GET', 'owner/staff')).status).toBe(403);
    expect((await ask('PUT', 'owner/settings', {})).status).toBe(403);
    expect((await ask('POST', 'owner/pairing-codes', { kind: 'KITCHEN' })).status).toBe(403);
  });
});

describe('pairing a screen', () => {
  /** The owner makes a code and signs out, as on a device that is not theirs. */
  const code = async (kind: string) => {
    await signInAs('owner@example.com');
    const made = String((await ask('POST', 'owner/pairing-codes', { kind })).data!.code);
    await ask('POST', 'staff/logout');
    return made;
  };

  it('opens the kitchen once the owner’s code is typed, and closes it when removed', async () => {
    const pairing = await code('KITCHEN');
    const view = open('/kitchen');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Pairing code'), pairing);
    await user.click(screen.getByRole('button', { name: 'Pair this screen' }));
    expect(await screen.findByRole('navigation', { name: 'Kitchen' })).toBeInTheDocument();

    const [device] = readState().devices;
    expect(device).toMatchObject({ kind: 'KITCHEN', name: 'Kitchen screen 1' });
    await signInAs('owner@example.com');
    expect((await ask('DELETE', `owner/devices/${device!.id}`)).status).toBe(204);
    await ask('POST', 'staff/logout');
    view.unmount();
    open('/kitchen');
    expect(await screen.findByLabelText('Pairing code')).toBeInTheDocument();
  });

  it('needs no code where the owner is signed in, and stays paired after sign-out', async () => {
    await signInAs('owner@example.com');
    const view = open('/kitchen');
    expect(await screen.findByRole('navigation', { name: 'Kitchen' })).toBeInTheDocument();
    expect(readState().devices).toMatchObject([{ kind: 'KITCHEN' }]);

    await ask('POST', 'staff/logout');
    view.unmount();
    open('/kitchen');
    expect(await screen.findByRole('navigation', { name: 'Kitchen' })).toBeInTheDocument();
    // Opening it again does not add it twice.
    expect(readState().devices).toHaveLength(1);
  });

  it('opens the TV the same way, but not for a manager', async () => {
    await signInAs('manager@example.com');
    expect((await ask('POST', 'owner/devices', { kind: 'DISPLAY' })).status).toBe(403);
    const view = open('/display');
    expect(await screen.findByLabelText('Pairing code')).toBeInTheDocument();
    view.unmount();

    await signInAs('owner@example.com');
    open('/display');
    await waitFor(() => expect(readState().devices).toMatchObject([{ kind: 'DISPLAY' }]));
    expect(screen.queryByLabelText('Pairing code')).not.toBeInTheDocument();
  });

  it('takes a code once, and only for the kind of screen it was made for', async () => {
    const pairing = await code('DISPLAY');
    expect((await ask('POST', 'devices/pair', { kind: 'KITCHEN', code: pairing })).status).toBe(
      400,
    );
    expect((await ask('POST', 'devices/pair', { kind: 'DISPLAY', code: pairing })).status).toBe(
      201,
    );
    expect((await ask('POST', 'devices/pair', { kind: 'DISPLAY', code: pairing })).status).toBe(
      400,
    );
  });

  it('says when a code is wrong', async () => {
    open('/display');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Pairing code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Pair this screen' }));
    expect(await screen.findByText(/That code is wrong or too old/)).toBeInTheDocument();
  });

  it('shows the owner a code and lists the screen', async () => {
    signInEverywhere();
    open('/owner?tab=Settings');
    const user = userEvent.setup();
    expect(await screen.findByText('Kitchen screen 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add a kitchen screen' }));
    expect(await screen.findByText('Type this code on the kitchen screen:')).toBeInTheDocument();
    expect(screen.getByText(readState().pairingCodes.KITCHEN!.code)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove TV screen 1' }));
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText('TV screen 1')).not.toBeInTheDocument());
  });
});
