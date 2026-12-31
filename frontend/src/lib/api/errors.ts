// One error type for every way a request can fail, and the message to show for each.

export type ApiErrorKind =
  'not-configured' | 'network' | 'timeout' | 'aborted' | 'http' | 'invalid-response';

interface ApiErrorDetails {
  status?: number;
  /** Raw error body. Its shape is unknown until the backend publishes a contract. */
  body?: unknown;
  cause?: unknown;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly body: unknown;

  constructor(kind: ApiErrorKind, { status, body, cause }: ApiErrorDetails = {}) {
    super(`API request failed: ${kind}${status ? ` (${status})` : ''}`, { cause });
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.body = body;
  }
}

/** The machine-readable `code` from an error body shaped as in the API contract, if present. */
export function errorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const body = error.body as { error?: { code?: unknown } } | null | undefined;
  const code = body?.error?.code;
  return typeof code === 'string' ? code : undefined;
}

/** True when the backend does not know who is asking. */
export const isSignedOut = (error: unknown) => error instanceof ApiError && error.status === 401;

/** A message that is safe to show anyone. Server error text is never passed through. */
export function userMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';

  switch (error.kind) {
    case 'not-configured':
      return 'This service is not connected yet.';
    case 'network':
      return 'We could not reach the server. Check your internet connection.';
    case 'timeout':
      return 'The server took too long to reply. Please try again.';
    case 'http':
      if (errorCode(error) === 'RESTAURANT_UNAVAILABLE') {
        return 'Ordering is not available here. Please ask a member of staff.';
      }
      // A guest has nothing to sign in to: the table QR code starts a new session.
      if (errorCode(error) === 'SESSION_EXPIRED') return 'Please scan the table QR code again.';
      if (error.status === 401) return 'Your session has ended. Please sign in again.';
      if (error.status === 403) return 'You do not have permission to do this.';
      return 'The server could not complete the request.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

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
