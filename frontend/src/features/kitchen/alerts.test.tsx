// When the kitchen screen makes a sound.

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { KitchenOrder } from '../../lib/api/schemas';
import { playNotes, unlockSound } from '../../shared/sound';
import { useChimes } from './alerts';

vi.mock('../../shared/sound', () => ({ playNotes: vi.fn(), unlockSound: vi.fn() }));

const order = (status: KitchenOrder['status'], id = 'one') =>
  ({ id, status, hurriedAt: null }) as KitchenOrder;

/** The screen loads `first`, then each later list in turn. */
function listen(first: KitchenOrder[], on = true) {
  return renderHook(({ orders }) => useChimes(orders, on), { initialProps: { orders: first } });
}

beforeEach(() => vi.clearAllMocks());

describe('the kitchen’s sounds', () => {
  it('rings for an order that was not there before', () => {
    const screen = listen([]);
    screen.rerender({ orders: [order('ACCEPTED')] });
    expect(playNotes).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when "Start cooking" is undone', () => {
    const screen = listen([order('ACCEPTED')]);
    screen.rerender({ orders: [order('PREPARING')] });
    screen.rerender({ orders: [order('ACCEPTED')] });
    expect(playNotes).not.toHaveBeenCalled();
  });

  it('wakes the sound on a tap, as a sleeping tablet needs', () => {
    listen([]);
    window.dispatchEvent(new Event('pointerdown'));
    expect(unlockSound).toHaveBeenCalled();
  });

  it('leaves the sound alone while it is off', () => {
    listen([], false);
    window.dispatchEvent(new Event('pointerdown'));
    expect(unlockSound).not.toHaveBeenCalled();
  });
});
