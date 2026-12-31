// Kitchen API calls. Only proposed: see docs/customer-api-proposal.md. The backend must accept
// them only from a paired kitchen screen.
import { z } from '../zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import { kitchenDishSchema, kitchenOrderSchema, type StatusChange } from './schemas';

async function read<T>(schema: z.ZodType<T>, path: string, signal?: AbortSignal): Promise<T> {
  const result = schema.safeParse(await apiRequest(`/v1/kitchen/${path}`, { signal }));
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

/** A change. The screen loads the list again afterwards, so the reply is not needed. */
async function send(method: 'POST' | 'PUT', path: string, body?: unknown) {
  await apiRequest(`/v1/kitchen/${path}`, { method, body });
}

const id = encodeURIComponent;

export const getKitchenOrders = (signal?: AbortSignal) =>
  read(z.object({ orders: z.array(kitchenOrderSchema) }), 'orders', signal);
export const changeStatus = (orderId: string, change: StatusChange) =>
  send('POST', `orders/${id(orderId)}/status`, change);
/** A new ready time, counted from now. */
export const setReadyIn = (orderId: string, minutes: number, expectedVersion: number) =>
  send('PUT', `orders/${id(orderId)}/eta`, { minutes, expectedVersion });
export const markHurrySeen = (orderId: string) => send('POST', `orders/${id(orderId)}/seen`);

export const getKitchenDishes = (signal?: AbortSignal) =>
  read(z.object({ dishes: z.array(kitchenDishSchema) }), 'dishes', signal);
export const setAvailable = (dishId: string, available: boolean) =>
  send('PUT', `dishes/${id(dishId)}/available`, { available });
