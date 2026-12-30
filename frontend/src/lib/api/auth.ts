// Sign-in and discount calls. Only proposed: see docs/customer-api-proposal.md.
// A real backend keeps the customer signed in with its own cookie; the app stores no sign-in data.
import type { z } from 'zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import { meSchema, rewardSchema, type Me, type Reward } from './schemas';

function parse<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

const me = async (path: string, body?: unknown): Promise<Me> => {
  const options = body === undefined ? {} : { method: 'POST' as const, body };
  return parse(meSchema, await apiRequest(`/v1/public/auth/${path}`, options));
};

export const getMe = () => me('me');
export async function sendCode(phone: string): Promise<void> {
  await apiRequest('/v1/public/auth/otp', { method: 'POST', body: { phone } });
}
export const verifyCode = (phone: string, code: string) => me('otp/verify', { phone, code });
/** `credential` is the ID token Google gives the browser. The backend has to check it. */
export const signInWithGoogle = (credential: string) => me('google', { credential });
export const signOut = () => me('logout', {});

export async function getReward(sessionId: string, signal?: AbortSignal): Promise<Reward> {
  const path = `/v1/public/table-sessions/${encodeURIComponent(sessionId)}/reward`;
  return parse(rewardSchema, await apiRequest(path, { signal })).reward;
}
