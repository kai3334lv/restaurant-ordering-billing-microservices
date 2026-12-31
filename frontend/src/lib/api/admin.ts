// Platform administrator calls. Only proposed: see docs/customer-api-proposal.md. The backend must
// check on every one of them that an administrator is asking.
import { z } from '../zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import { restaurantAccountSchema } from './schemas';

const listSchema = z.object({ restaurants: z.array(restaurantAccountSchema) });

export async function getRestaurants(signal?: AbortSignal) {
  const result = listSchema.safeParse(await apiRequest('/v1/admin/restaurants', { signal }));
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

export const addRestaurant = (name: string, ownerEmail: string) =>
  apiRequest('/v1/admin/restaurants', { method: 'POST', body: { name, ownerEmail } });

/** Switching a restaurant off stops its customers ordering and its staff screens. */
export const setRestaurantActive = (restaurantId: string, active: boolean) =>
  apiRequest(`/v1/admin/restaurants/${encodeURIComponent(restaurantId)}`, {
    method: 'PATCH',
    body: { active },
  });
