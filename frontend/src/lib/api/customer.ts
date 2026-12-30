// Customer API calls. Only proposed: see docs/customer-api-proposal.md.
import type { z } from 'zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import { menuSchema, tableSessionSchema, type Menu, type TableSession } from './schemas';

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

export async function getMenu(sessionId: string, signal?: AbortSignal): Promise<Menu> {
  const path = `/v1/public/table-sessions/${encodeURIComponent(sessionId)}/menu`;
  return parse(menuSchema, await apiRequest(path, { signal }));
}
