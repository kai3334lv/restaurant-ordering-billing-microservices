import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { Providers } from './Providers';
import { routes } from './routes';

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  );
}

describe('routing', () => {
  it.each([
    ['/', 'Restaurant ordering'],
    ['/t/abc123', 'Menu'],
    ['/kitchen', 'Kitchen'],
    ['/owner', 'Owner dashboard'],
    ['/display', 'Order status'],
    ['/nothing-here', 'Page not found'],
  ])('%s shows "%s"', async (path, heading) => {
    open(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('does not show the table token on the customer screen', async () => {
    open('/t/secret-token');
    await screen.findByRole('heading', { level: 1 });
    expect(document.body).not.toHaveTextContent('secret-token');
  });

  it('uses the TV theme on the display', async () => {
    open('/display');
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.closest('[data-theme]')).toHaveAttribute('data-theme', 'tv');
  });
});
