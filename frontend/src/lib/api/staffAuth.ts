// Sign-in for staff and pairing for kitchen screens and TVs. Only proposed: see
// docs/customer-api-proposal.md. A real backend keeps both with its own cookie; the app stores no
// password, token or code.
import type { z } from 'zod';
import { ApiError, isSignedOut } from './errors';
import { apiRequest } from './index';
import { deviceSchema, staffSessionSchema, type DeviceKind } from './schemas';

/** "Nobody is signed in" is an answer, not a failure: it comes back as null. */
async function whoIs<T>(
  schema: z.ZodType<T>,
  path: string,
  signal?: AbortSignal,
): Promise<T | null> {
  let data: unknown;
  try {
    data = await apiRequest(path, { signal });
  } catch (error) {
    if (isSignedOut(error)) return null;
    throw error;
  }
  const result = schema.safeParse(data);
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

export const getStaffSession = (signal?: AbortSignal) =>
  whoIs(staffSessionSchema, '/v1/staff/me', signal);
export const signInStaff = (email: string, password: string) =>
  apiRequest('/v1/staff/login', { method: 'POST', body: { email, password } });
export const signOutStaff = () => apiRequest('/v1/staff/logout', { method: 'POST' });

export const getDevice = (kind: DeviceKind, signal?: AbortSignal) =>
  whoIs(deviceSchema, `/v1/devices/me?kind=${kind}`, signal);
/** Makes the device the owner is signed in on a kitchen screen or TV, without a code. */
export const setUpOwnDevice = (kind: DeviceKind) =>
  apiRequest('/v1/owner/devices', { method: 'POST', body: { kind } });
export const pairDevice = (kind: DeviceKind, code: string) =>
  apiRequest('/v1/devices/pair', { method: 'POST', body: { kind, code } });
