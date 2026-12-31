// The platform administrator, and what switching a restaurant off does to everyone else.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { ApiError, overrideTransport, userMessage } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { SAMPLE_PASSWORD, signInEverywhere } from '../../mocks/mockStaff';
import { changeState, readState } from '../../mocks/mockStore';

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

const signedInAs = (email: string) => changeState((state) => void (state.staffEmail = email));
const switchedOff = () => changeState((state) => void (state.restaurantsOff = ['sample']));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const field = (name: string) => screen.getByRole('textbox', { name });

const ask = (method: string, path: string, body?: object) =>
  mockFetch(`${MOCK_BASE_URL}/v1/${path}`, { method, body: body && JSON.stringify(body) });
const startSession = () => ask('POST', 'public/table-sessions', { tableToken: 'demo' });

describe('platform admin', () => {
  it('asks who is there, then adds a restaurant', async () => {
    const user = userEvent.setup();
    open('/admin');
    await user.type(await screen.findByLabelText('Email'), 'admin@example.com');
    await user.type(screen.getByLabelText('Password'), SAMPLE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Restaurants (1)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add restaurant' }));
    expect(screen.getByText('Type the restaurant’s name.')).toBeInTheDocument();
    expect(screen.getByText('Type an email address.')).toBeInTheDocument();

    await user.type(field('Restaurant name'), 'Spice Route');
    await user.type(field('Owner’s email'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Add restaurant' }));

    expect(await screen.findByRole('heading', { name: 'Restaurants (2)' })).toBeInTheDocument();
    expect(screen.getByText('asha@example.com')).toBeInTheDocument();
    await waitFor(() => expect(field('Restaurant name')).toHaveValue(''));

    // The same one twice is refused.
    await user.type(field('Restaurant name'), 'spice route');
    await user.type(field('Owner’s email'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Add restaurant' }));
    expect(await screen.findByText('That restaurant is already on the list.')).toBeVisible();
    expect(readState().addedRestaurants).toHaveLength(1);
  });

  it('asks before switching a restaurant off, and switches it on again', async () => {
    const user = userEvent.setup();
    signedInAs('admin@example.com');
    open('/admin');
    const toggle = await screen.findByRole('switch', { name: /is switched on/ });

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Keep it on' }));
    expect(toggle).toBeChecked();
    expect((await startSession()).status).toBe(200);

    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: 'Switch off' }));
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect((await startSession()).status).toBe(409);

    await user.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    expect((await startSession()).status).toBe(200);
  });

  it('cannot see a restaurant’s orders or money, and others cannot manage restaurants', async () => {
    signedInAs('admin@example.com');
    for (const path of ['owner/orders', 'owner/bills', 'owner/settings']) {
      expect((await ask('GET', path)).status).toBe(403);
    }
    for (const email of ['owner@example.com', 'manager@example.com']) {
      signedInAs(email);
      expect((await ask('GET', 'admin/restaurants')).status).toBe(403);
      expect((await ask('PATCH', 'admin/restaurants/sample', { active: false })).status).toBe(403);
    }
    signedInAs('owner@example.com');
    expect(readState().restaurantsOff).toEqual([]);
  });

  it.each(['/owner', '/phone'])('%s sends the administrator to their own page', async (path) => {
    signedInAs('admin@example.com');
    open(path);
    expect(await screen.findByRole('link', { name: 'Go to platform admin' })).toBeInTheDocument();
  });

  it('tells an owner who opens the admin page that it is not for them', async () => {
    signedInAs('owner@example.com');
    open('/admin');
    expect(
      await screen.findByText('Only the platform administrator can open this'),
    ).toBeInTheDocument();
    expect(await button('Sign out')).toBeInTheDocument();
  });
});

describe('a switched-off restaurant', () => {
  it.each(['/owner', '/phone', '/kitchen', '/display'])('says so on %s', async (path) => {
    signInEverywhere();
    switchedOff();
    open(path);
    expect(await screen.findByText('This restaurant is switched off')).toBeInTheDocument();
  });

  it('tells a customer who was already ordering what to do', () => {
    const refused = new ApiError('http', {
      status: 409,
      body: { error: { code: 'RESTAURANT_UNAVAILABLE' } },
    });
    expect(userMessage(refused)).toContain('ask a member of staff');
  });

  it('takes no customers', async () => {
    switchedOff();
    open('/t/demo');
    expect(await screen.findByText('Ordering is not available here')).toBeInTheDocument();
  });
});
