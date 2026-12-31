// Settings for loading server data, mainly when a failed request is tried again.

import { QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '../lib/api';
import { isSignedOut } from '../lib/api/errors';

const MAX_RETRIES = 2;

/** Retry only problems that can fix themselves. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES || !(error instanceof ApiError)) return false;
  if (error.kind === 'network' || error.kind === 'timeout') return true;
  return error.kind === 'http' && (error.status ?? 0) >= 500;
}

export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    // A list that answers "who are you?" means the sign-in has ended or the screen was removed.
    // Checking again brings up the sign-in screen.
    queryCache: new QueryCache({
      onError: (error) => {
        if (isSignedOut(error)) void client.invalidateQueries({ queryKey: ['staff'] });
      },
    }),
    defaultOptions: {
      queries: { retry: shouldRetry },
      // Never repeat an action automatically: it could create a second order or payment. Without a
      // connection it fails at once and says so, rather than waiting and being sent later.
      mutations: { retry: false, networkMode: 'always' },
    },
  });
  return client;
}
