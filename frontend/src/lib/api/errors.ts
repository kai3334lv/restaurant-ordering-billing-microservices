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
      if (error.status === 401) return 'Your session has ended. Please sign in again.';
      if (error.status === 403) return 'You do not have permission to do this.';
      return 'The server could not complete the request.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
