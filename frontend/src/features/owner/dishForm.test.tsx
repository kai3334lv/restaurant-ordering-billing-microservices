// The dish form for a restaurant that is just starting out.

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Providers } from '../../app/Providers';
import { DishForm } from './DishForm';

describe('a restaurant with no categories yet', () => {
  it('asks for the name of the first one', async () => {
    const user = userEvent.setup();
    render(
      <Providers>
        <DishForm categories={[]} onDone={() => {}} />
      </Providers>,
    );

    expect(screen.getByRole('textbox', { name: 'New category name' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save dish' }));
    expect(screen.getByText('Name the new category.')).toBeInTheDocument();
  });
});
