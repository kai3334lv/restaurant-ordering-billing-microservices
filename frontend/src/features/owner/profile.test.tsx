// The restaurant's logo, address and cooking time: what the owner sets and a customer then sees.

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '../../app/Providers';
import { routes } from '../../app/routes';
import { overrideTransport } from '../../lib/api';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { restaurant } from '../../mocks/mockRestaurant';
import { signInEverywhere } from '../../mocks/mockStaff';
import { readLogo } from './logo';

// The test browser cannot draw pictures, so the shrinking itself is checked in the real browsers.
vi.mock('./logo', async (importOriginal) => {
  const real = await importOriginal<typeof import('./logo')>();
  return { ...real, readLogo: vi.fn(real.readLogo) };
});

const PICTURE = 'data:image/png;base64,bG9nbw==';

afterEach(() => overrideTransport(null));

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

const picker = () => screen.findByLabelText('Logo picture');
const png = () => new File(['x'], 'logo.png', { type: 'image/png' });

describe('the restaurant’s profile', () => {
  it('welcomes a customer with the logo and address the owner added', async () => {
    vi.mocked(readLogo).mockResolvedValueOnce(PICTURE);
    const user = userEvent.setup();
    const owner = open('/owner?tab=Settings');
    await user.upload(await picker(), png());
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Your logo' })).toHaveAttribute('src', PICTURE),
    );

    const address = screen.getByRole('textbox', { name: 'Address' });
    await user.clear(address);
    await user.type(address, '4 Lake Street');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(restaurant().address).toBe('4 Lake Street'));
    // Saving the details keeps the logo.
    expect(restaurant().logoUrl).toBe(PICTURE);
    owner.unmount();

    const customer = open('/t/demo');
    expect(
      await screen.findByRole('heading', { name: 'Welcome to Sample Kitchen' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/4 Lake Street/)).toBeInTheDocument();
    expect(customer.container.querySelector(`img[src="${PICTURE}"]`)).not.toBeNull();
  });

  it('removes the logo', async () => {
    open('/owner?tab=Settings');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove logo' }));
    expect(await screen.findByText('No logo yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add logo' })).toBeInTheDocument();
    expect(restaurant().logoUrl).toBeNull();
  });

  it('says why a file cannot be a logo', async () => {
    // As if the owner chose "all files" in the picker.
    const user = userEvent.setup({ applyAccept: false });
    open('/owner?tab=Settings');
    const before = restaurant().logoUrl;
    await user.upload(await picker(), new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a PNG, JPG or WebP');
    expect(restaurant().logoUrl).toBe(before);
  });

  it('takes a cooking time from 1 to 180 minutes', async () => {
    const user = userEvent.setup();
    open('/owner?tab=Settings');
    const minutes = await screen.findByRole('textbox', { name: 'Usual cooking time (minutes)' });
    expect(minutes).toHaveValue('15');

    await user.clear(minutes);
    await user.type(minutes, '0');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    expect(screen.getByText('Type a number from 1 to 180.')).toBeInTheDocument();
    expect(restaurant().cookingMinutes).toBe(15);

    await user.clear(minutes);
    await user.type(minutes, '25');
    await user.click(screen.getByRole('button', { name: 'Save details' }));
    await waitFor(() => expect(restaurant().cookingMinutes).toBe(25));
  });
});
