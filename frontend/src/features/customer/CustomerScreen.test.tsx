import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';

function open(token: string, fetchFn: typeof fetch = mockFetch) {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn });
  const router = createMemoryRouter(routes, { initialEntries: [`/t/${token}`] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

afterEach(() => overrideTransport(null));

const heading = (name: string) => screen.findByRole('heading', { name });

describe('customer menu', () => {
  it('shows the restaurant, the table and the menu from the backend', async () => {
    open('demo');

    expect(await heading('Welcome to Sample Kitchen')).toBeInTheDocument();
    expect(screen.getByText('Table T04')).toBeInTheDocument();
    const starters = await screen.findByRole('region', { name: 'Starters' });
    expect(within(starters).getByRole('heading', { name: 'Paneer Tikka' })).toBeInTheDocument();
    // The card has the name and the veg symbol; the price is on the dish's own page.
    expect(within(starters).getAllByRole('img', { name: 'Veg' })).not.toHaveLength(0);
  });

  it('searches, filters and can be cleared', async () => {
    const user = userEvent.setup();
    open('demo');
    const search = await screen.findByRole('searchbox', { name: 'Search the menu' });

    await user.type(search, 'sushi');
    expect(await heading('No dishes match')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Favourites' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    // Veg dishes show at first; the switch moves to non-veg and back.
    const nonVeg = screen.getByRole('switch', { name: 'Non-veg dishes' });
    expect(nonVeg).not.toBeChecked();
    expect(screen.queryByRole('heading', { name: 'Butter Chicken' })).not.toBeInTheDocument();

    await user.click(nonVeg);

    expect(nonVeg).toBeChecked();
    expect(screen.queryByRole('heading', { name: 'Paneer Tikka' })).not.toBeInTheDocument();
    // A favourite, so it is listed twice.
    expect(screen.getAllByRole('heading', { name: 'Butter Chicken' })).not.toHaveLength(0);
  });

  it('marks sold-out dishes', async () => {
    open('demo');
    const desserts = await screen.findByRole('region', { name: 'Desserts' });
    expect(within(desserts).getByText('Sold out')).toBeInTheDocument();
  });

  it('says when the restaurant is not taking orders but still shows the menu', async () => {
    open('demo-closed');
    expect(await screen.findByText(/not taking orders right now/)).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Starters' })).toBeInTheDocument();
  });

  it.each([
    ['wrong-code', 'This QR code does not work'],
    ['demo-inactive', 'This table is not taking orders'],
  ])('explains the problem for %s', async (token, title) => {
    open(token);
    expect(await heading(title)).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('offers a retry when the response does not match the contract', async () => {
    const wrongShape = vi.fn<typeof fetch>(async () => new Response('{"sessionId":1}'));
    open('demo', wrongShape);

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(wrongShape).toHaveBeenCalledTimes(2);
  });
});
