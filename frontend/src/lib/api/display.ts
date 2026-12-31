// TV screen API call. Only proposed: see docs/customer-api-proposal.md. A real screen would need
// its own read-only sign-in.
import { z } from '../zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import { tvOrderSchema } from './schemas';

const boardSchema = z.object({ orders: z.array(tvOrderSchema) });

/** The orders to show, oldest first. */
export async function getBoard(signal?: AbortSignal) {
  const result = boardSchema.safeParse(await apiRequest('/v1/display/board', { signal }));
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}
