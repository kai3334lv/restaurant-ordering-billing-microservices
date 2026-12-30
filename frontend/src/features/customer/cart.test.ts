// The rules behind the cart and the protection against ordering twice.

import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api';
import { addToCart, loadCart, type CartLine } from './cart';
import { forgetAttempt, orderAttempt, wasRefused } from './pendingOrder';

const item = { menuItemId: 'dish', quantity: 2, optionIds: ['a', 'b'], note: '' };

describe('cart', () => {
  it('joins the same choice and keeps different ones apart', () => {
    let lines: CartLine[] = addToCart([], item, 20);
    lines = addToCart(lines, { ...item, optionIds: ['b', 'a'] }, 20);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.quantity).toBe(4);

    lines = addToCart(lines, { ...item, note: 'Less oil' }, 20);
    expect(lines).toHaveLength(2);
  });

  it('never goes over the largest quantity allowed', () => {
    const lines = addToCart(addToCart([], item, 3), item, 3);
    expect(lines[0]!.quantity).toBe(3);
  });

  it.each(['not json', '{"a":1}', '[{"menuItemId":"dish","quantity":-1}]'])(
    'ignores altered storage: %s',
    (saved) => {
      localStorage.setItem('cart:session', saved);
      expect(loadCart('session')).toEqual([]);
    },
  );
});

describe('order attempts', () => {
  const order = { items: [item], specialInstructions: '', expectedTotal: 100 };

  it('resends an unanswered order unchanged, even if the price has moved', () => {
    const first = orderAttempt('s', order);
    expect(orderAttempt('s', { ...order, expectedTotal: 200 })).toEqual(first);
  });

  it('uses a new key once the order differs or the old one was settled', () => {
    const first = orderAttempt('s', order);
    const changed = orderAttempt('s', { ...order, specialInstructions: 'No onions' });
    expect(changed.key).not.toBe(first.key);

    forgetAttempt('s');
    expect(orderAttempt('s', order).key).not.toBe(first.key);
  });

  it('forgets the key only when the backend clearly refused', () => {
    expect(wasRefused(new ApiError('http', { status: 409 }))).toBe(true);
    expect(wasRefused(new ApiError('http', { status: 503 }))).toBe(false);
    expect(wasRefused(new ApiError('http', { status: 429 }))).toBe(false);
    expect(wasRefused(new ApiError('timeout'))).toBe(false);
  });
});
