// Customer API calls. Only proposed: see docs/customer-api-proposal.md.
import { z } from '../zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import {
  billSchema,
  menuSchema,
  orderSchema,
  paymentSchema,
  quoteSchema,
  tableSessionSchema,
  type Bill,
  type CartItem,
  type Menu,
  type NewOrder,
  type NewPayment,
  type Order,
  type Payment,
  type Quote,
  type TableSession,
} from './schemas';

function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

/** Safe to repeat: the contract returns the same session for the same phone and table. */
export async function startTableSession(
  tableToken: string,
  signal?: AbortSignal,
): Promise<TableSession> {
  const data = await apiRequest('/v1/public/table-sessions', {
    method: 'POST',
    body: { tableToken },
    signal,
  });
  return parse(tableSessionSchema, data);
}

const sessionPath = (sessionId: string) =>
  `/v1/public/table-sessions/${encodeURIComponent(sessionId)}`;

export async function getMenu(sessionId: string, signal?: AbortSignal): Promise<Menu> {
  return parse(menuSchema, await apiRequest(`${sessionPath(sessionId)}/menu`, { signal }));
}

/** Asks the backend to price the cart. It changes nothing, so it is safe to repeat. */
export async function getQuote(
  sessionId: string,
  items: CartItem[],
  signal?: AbortSignal,
): Promise<Quote> {
  const data = await apiRequest(`${sessionPath(sessionId)}/quote`, {
    method: 'POST',
    body: { items },
    signal,
  });
  return parse(quoteSchema, data);
}

/** Sending the same key and order again returns the first order instead of creating another. */
export async function placeOrder(
  sessionId: string,
  order: NewOrder,
  idempotencyKey: string,
): Promise<Order> {
  const data = await apiRequest(`${sessionPath(sessionId)}/orders`, {
    method: 'POST',
    body: order,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return parse(orderSchema, data);
}

export async function getOrder(
  sessionId: string,
  orderId: string,
  signal?: AbortSignal,
): Promise<Order> {
  const path = `${sessionPath(sessionId)}/orders/${encodeURIComponent(orderId)}`;
  return parse(orderSchema, await apiRequest(path, { signal }));
}

export async function getOrders(sessionId: string, signal?: AbortSignal): Promise<Order[]> {
  const data = await apiRequest(`${sessionPath(sessionId)}/orders`, { signal });
  return parse(z.object({ orders: z.array(orderSchema) }), data).orders;
}

/** `expectedVersion` makes the backend refuse if the order has changed since the phone read it. */
export async function cancelOrder(
  sessionId: string,
  orderId: string,
  expectedVersion: number,
): Promise<Order> {
  const path = `${sessionPath(sessionId)}/orders/${encodeURIComponent(orderId)}/cancel`;
  const data = await apiRequest(path, { method: 'POST', body: { expectedVersion } });
  return parse(orderSchema, data);
}

export async function getBills(sessionId: string, signal?: AbortSignal): Promise<Bill[]> {
  const data = await apiRequest(`${sessionPath(sessionId)}/bills`, { signal });
  return parse(z.object({ bills: z.array(billSchema) }), data).bills;
}

export async function getBill(
  sessionId: string,
  billId: string,
  signal?: AbortSignal,
): Promise<Bill> {
  const path = `${sessionPath(sessionId)}/bills/${encodeURIComponent(billId)}`;
  return parse(billSchema, await apiRequest(path, { signal }));
}

/** Starts a payment. It is not paid until the backend says so; see the bill's status. */
export async function startPayment(
  sessionId: string,
  billId: string,
  payment: NewPayment,
  idempotencyKey: string,
): Promise<Payment> {
  const path = `${sessionPath(sessionId)}/bills/${encodeURIComponent(billId)}/payments`;
  const data = await apiRequest(path, {
    method: 'POST',
    body: payment,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return parse(paymentSchema, data);
}

export async function cancelPayment(sessionId: string, paymentId: string): Promise<Payment> {
  const path = `${sessionPath(sessionId)}/payments/${encodeURIComponent(paymentId)}/cancel`;
  return parse(paymentSchema, await apiRequest(path, { method: 'POST', body: {} }));
}
