import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Switch } from './Switch';

function Example() {
  const [on, setOn] = useState(false);
  return <Switch checked={on} onChange={setOn} label="Non-veg dishes" />;
}

/** A finger dragged sideways. jsdom has no pointer events of its own, so plain mouse ones stand in. */
function swipe(element: HTMLElement, from: number, to: number) {
  fireEvent(element, new MouseEvent('pointerdown', { bubbles: true, clientX: from }));
  fireEvent(element, new MouseEvent('pointerup', { bubbles: true, clientX: to }));
}

describe('Switch', () => {
  it('turns with a tap and with the keyboard', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const toggle = screen.getByRole('switch');

    await user.click(toggle);
    expect(toggle).toBeChecked();
    await user.keyboard(' ');
    expect(toggle).not.toBeChecked();
  });

  it('follows a swipe, and ignores the click that comes after it', () => {
    render(<Example />);
    const toggle = screen.getByRole('switch');

    swipe(toggle, 10, 60);
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();

    // Swiping the way it is already set changes nothing.
    swipe(toggle, 10, 60);
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();

    swipe(toggle, 60, 10);
    expect(toggle).not.toBeChecked();
  });
});
