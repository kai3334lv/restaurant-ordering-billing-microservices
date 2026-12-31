// Saves an order or payment with a key before sending, so a retry can't make a second one.
import { z } from '../../lib/zod';
import { ApiError } from '../../lib/api';
import {
  cartItemSchema,
  paymentMethodSchema,
  type NewOrder,
  type NewPayment,
} from '../../lib/api/schemas';
import { randomId } from '../../shared/randomId';

const orderSchema = z.object({
  items: z.array(cartItemSchema),
  specialInstructions: z.string(),
  expectedTotal: z.number(),
});
const paymentSchema = z.object({ method: paymentMethodSchema, expectedAmount: z.number() });

export interface Attempt<T> {
  key: string;
  body: T;
}

const memory = new Map<string, Attempt<unknown>>();

function read<T>(name: string, schema: z.ZodType<T>): Attempt<T> | undefined {
  try {
    const saved = localStorage.getItem(name);
    if (saved) return z.object({ key: z.string(), body: schema }).parse(JSON.parse(saved));
  } catch {
    // Fall back to what this page remembers.
  }
  return memory.get(name) as Attempt<T> | undefined;
}

/**
 * The attempt to send. An unanswered attempt for the same thing is sent again exactly as it was,
 * even if the price has changed since: if the backend never got it, it refuses the old amount and
 * the customer is asked to confirm the new one.
 */
function attempt<T>(
  name: string,
  schema: z.ZodType<T>,
  body: T,
  contents: (value: T) => string,
): Attempt<T> {
  const pending = read(name, schema);
  if (pending && contents(pending.body) === contents(body)) return pending;

  const fresh = { key: randomId(), body };
  memory.set(name, fresh);
  try {
    localStorage.setItem(name, JSON.stringify(fresh));
  } catch {
    // Storage can be blocked. Retrying still works until the page is closed.
  }
  return fresh;
}

function forget(name: string): void {
  memory.delete(name);
  try {
    localStorage.removeItem(name);
  } catch {
    // Nothing was stored.
  }
}

const orderName = (sessionId: string) => `order-attempt:${sessionId}`;
const paymentName = (sessionId: string, billId: string) => `payment-attempt:${sessionId}:${billId}`;

/** What makes two tries the same order. The total is left out on purpose: see `attempt`. */
export const orderAttempt = (sessionId: string, order: NewOrder) =>
  attempt(orderName(sessionId), orderSchema, order, (value) =>
    JSON.stringify([value.items, value.specialInstructions]),
  );

export const paymentAttempt = (sessionId: string, billId: string, payment: NewPayment) =>
  attempt(paymentName(sessionId, billId), paymentSchema, payment, (value) => value.method);

export const forgetAttempt = (sessionId: string) => forget(orderName(sessionId));

export const forgetPaymentAttempt = (sessionId: string, billId: string) =>
  forget(paymentName(sessionId, billId));

/** True when the backend clearly refused, so nothing was made and the key can be thrown away. */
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
