import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, ErrorState, Modal, StatusBadge, TextField, ToastProvider, useToast } from '..';

afterEach(() => vi.useRealTimers());

describe('Button', () => {
  it('does not submit forms by accident', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  it('cannot be pressed while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Pay
      </Button>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Pay' }));

    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('connects the label, hint and error to the input', () => {
    render(<TextField label="Table name" hint="For example T10" error="Name already used" />);
    const input = screen.getByRole('textbox', { name: 'Table name' });

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/For example T10.*Name already used/);
  });
});

describe('StatusBadge', () => {
  it('shows a word, not only a colour', () => {
    render(<StatusBadge tone="done" label="Ready" />);
    expect(screen.getByText('Ready')).toBeVisible();
  });
});

describe('ErrorState', () => {
  it('announces the problem and offers a retry', async () => {
    const onRetry = vi.fn();
    render(<ErrorState description="Could not load" onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('Modal', () => {
  it('shows its content only while open', () => {
    const { rerender } = render(
      <Modal open={false} title="Confirm" onClose={() => undefined}>
        Body
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal open title="Confirm" onClose={() => undefined}>
        Body
      </Modal>,
    );

    expect(screen.getByRole('dialog', { name: 'Confirm' })).toHaveTextContent('Body');
  });
});

describe('Toast', () => {
  function Trigger() {
    const show = useToast();
    return (
      <>
        <button type="button" onClick={() => show({ message: 'Saved' })}>
          info
        </button>
        <button type="button" onClick={() => show({ message: 'Failed', tone: 'danger' })}>
          error
        </button>
      </>
    );
  }

  it('removes ordinary messages after a while but keeps errors', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    act(() => screen.getByText('info').click());
    act(() => screen.getByText('error').click());
    act(() => vi.advanceTimersByTime(6000));

    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });
});
