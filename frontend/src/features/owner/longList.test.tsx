// The dashboard's lists after a busy day: a few are shown, the rest are one button away.

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LongList } from './common';

const numbers = Array.from({ length: 45 }, (_, index) => index + 1);
const row = (number: number) => <li key={number}>Order {number}</li>;
const shown = () => screen.getAllByRole('listitem').map((item) => item.textContent);

describe('a long list', () => {
  it('shows the first twenty, then the rest when asked', async () => {
    const user = userEvent.setup();
    render(<LongList items={numbers} row={row} />);
    expect(shown()).toHaveLength(20);

    await user.click(screen.getByRole('button', { name: 'Show 20 more' }));
    expect(shown()).toHaveLength(40);

    await user.click(screen.getByRole('button', { name: 'Show 5 more' }));
    expect(shown()).toHaveLength(45);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('never hides what still needs doing, and keeps the order', () => {
    render(<LongList items={numbers} row={row} always={(number) => number === 44} />);
    expect(shown()).toHaveLength(21);
    expect(shown().slice(-2)).toEqual(['Order 20', 'Order 44']);
  });
});
