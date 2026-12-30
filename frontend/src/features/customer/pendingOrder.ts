// Saves an order or payment with a key before sending, so a retry can't make a second one.
import { z } from 'zod';
import { ApiError } from '../../lib/api';
import { cartItemSchema, type NewOrder } from '../../lib/api/schemas';
import { randomId } from '../../shared/randomId';

const attemptSchema = z.object({
  key: z.string(),
  order: z.object({
    items: z.array(cartItemSchema),
    specialInstructions: z.string(),
    expectedTotal: z.number(),
  }),
});
export type OrderAttempt = z.infer<typeof attemptSchema>;

const storageKey = (sessionId: string) => `order-attempt:${sessionId}`;
const memory = new Map<string, OrderAttempt>();

/** What makes two tries the same order. The total is left out on purpose: see below. */
const contents = (order: NewOrder) => JSON.stringify([order.items, order.specialInstructions]);

function read(sessionId: string): OrderAttempt | undefined {
  try {
    const saved = localStorage.getItem(storageKey(sessionId));
    if (saved) return attemptSchema.parse(JSON.parse(saved));
  } catch {
    // Fall back to what this page remembers.
  }
  return memory.get(sessionId);
}

/**
 * The attempt to send. An unanswered attempt for the same dishes is sent again exactly as it was,
 * even if the price has changed since: if the backend never got it, it refuses the old total and
 * the customer is asked to confirm the new one.
 */
export function orderAttempt(sessionId: string, order: NewOrder): OrderAttempt {
  const pending = read(sessionId);
  if (pending && contents(pending.order) === contents(order)) return pending;

  const attempt = { key: randomId(), order };
  memory.set(sessionId, attempt);
  try {
    localStorage.setItem(storageKey(sessionId), JSON.stringify(attempt));
  } catch {
    // Storage can be blocked. Retrying still works until the page is closed.
  }
  return attempt;
}

export function forgetAttempt(sessionId: string): void {
  memory.delete(sessionId);
  try {
    localStorage.removeItem(storageKey(sessionId));
  } catch {
    // Nothing was stored.
  }
}

/** True when the backend clearly refused, so no order exists and the key can be thrown away. */
export function wasRefused(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === 'http' &&
    (error.status ?? 500) >= 400 &&
    (error.status ?? 500) < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}
