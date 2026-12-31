// Losing the internet: every screen says so, and a tap fails at once instead of being sent later.

import { onlineManager, useMutation } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Providers } from './Providers';

afterEach(() => onlineManager.setOnline(true));

/** The browser gains or loses its connection. */
function connection(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
}

const send = vi.fn(async () => {
  throw new Error('no connection');
});

function Action() {
  const action = useMutation({ mutationFn: send });
  return <button onClick={() => action.mutate()}>{action.isError ? 'Failed' : 'Send'}</button>;
}

describe('without a connection', () => {
  it('warns until the internet is back', () => {
    render(<Providers>The screen</Providers>);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    connection(false);
    expect(screen.getByRole('alert')).toHaveTextContent('No internet connection');

    connection(true);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('fails a tap straight away, and does not send it again by itself', async () => {
    render(
      <Providers>
        <Action />
      </Providers>,
    );
    connection(false);
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('button', { name: 'Failed' })).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);

    connection(true);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });
});
