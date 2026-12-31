// The cart, saved on the phone. No prices kept here.
import { useCallback, useEffect, useState } from 'react';
import { cartItemSchema, type CartItem } from '../../lib/api/schemas';
import { z } from '../../lib/zod';
import { randomId } from '../../shared/randomId';

const cartLineSchema = cartItemSchema.extend({ key: z.string() });
export type CartLine = z.infer<typeof cartLineSchema>;

const storageKey = (sessionId: string) => `cart:${sessionId}`;

/** The same dish with the same choices and note. */
const sameChoice = (a: CartItem, b: CartItem) =>
  a.menuItemId === b.menuItemId &&
  a.note === b.note &&
  [...a.optionIds].sort().join() === [...b.optionIds].sort().join();

export function addToCart(lines: CartLine[], item: CartItem, maxQuantity: number): CartLine[] {
  const existing = lines.find((line) => sameChoice(line, item));
  if (!existing) return [...lines, { ...item, key: randomId() }];
  const quantity = Math.min(existing.quantity + item.quantity, maxQuantity);
  return lines.map((line) => (line === existing ? { ...line, quantity } : line));
}

export const toCartItems = (lines: CartLine[]): CartItem[] =>
  lines.map(({ menuItemId, quantity, optionIds, note }) => ({
    menuItemId,
    quantity,
    optionIds,
    note,
  }));

export const itemCount = (lines: CartLine[]) => lines.reduce((sum, line) => sum + line.quantity, 0);

/** Anything unreadable or altered in storage is ignored rather than trusted. */
export function loadCart(sessionId: string): CartLine[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(sessionId)) ?? '[]');
    return z.array(cartLineSchema).parse(saved);
  } catch {
    return [];
  }
}

function saveCart(sessionId: string, lines: CartLine[]) {
  try {
    localStorage.setItem(storageKey(sessionId), JSON.stringify(lines));
  } catch {
    // Storage can be full or blocked. The cart then lasts only until the page is closed.
  }
}

export function useCart(sessionId: string) {
  const [lines, setLines] = useState(() => loadCart(sessionId));

  useEffect(() => saveCart(sessionId, lines), [sessionId, lines]);

  // Keeps two open tabs in step.
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey(sessionId)) setLines(loadCart(sessionId));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [sessionId]);

  const add = useCallback(
    (item: CartItem, maxQuantity: number) => setLines((old) => addToCart(old, item, maxQuantity)),
    [],
  );
  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((old) => old.map((line) => (line.key === key ? { ...line, quantity } : line)));
  }, []);
  const remove = useCallback((key: string) => {
    setLines((old) => old.filter((line) => line.key !== key));
  }, []);
  const clear = useCallback(() => setLines([]), []);

  return { lines, add, setQuantity, remove, clear };
}

export type Cart = ReturnType<typeof useCart>;
