import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTapGuard } from './tapGuard';

const first = vi.fn();
const second = vi.fn();

function TwoButtons() {
  useTapGuard();
  return (
    <>
      <button data-tap-guard onClick={first}>
        Pay
      </button>
      <button onClick={second}>Back</button>
    </>
  );
}

/** A tap with a finger: `detail` is 1 or more, unlike a press of the Enter key. */
const tap = (name: string, detail = 1) =>
  fireEvent.click(screen.getByRole('button', { name }), { detail, clientX: 100, clientY: 200 });

describe('tap guard', () => {
  it('ignores a second tap that lands on something else in the same spot', () => {
    render(<TwoButtons />);
    tap('Pay');
    tap('Back', 2);

    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  it('keeps repeated taps on one button, and keyboard presses', () => {
    render(<TwoButtons />);
    tap('Pay');
    tap('Pay', 2);
    tap('Back', 0);

    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledOnce();
  });
});
