import { ApiError } from './errors';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal | undefined;
  timeoutMs?: number;
}

interface ClientOptions {
  baseUrl: string | null;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Transport only: this file knows no endpoints and assumes no response shapes.
 * The result is `unknown` so that each caller must check it against the real contract.
 */
export function createHttpClient({ baseUrl, fetchFn, timeoutMs = 10_000 }: ClientOptions) {
  return async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
    if (!baseUrl) throw new ApiError('not-configured');

    const { method = 'GET', headers, signal } = options;
    // Another website can make a browser send us a plain POST, but not one marked as JSON. So
    // every POST is JSON, even an empty one, and the backend can refuse anything else.
    const body = options.body ?? (method === 'POST' ? {} : undefined);
    // Give up if the server is too slow, or if the screen that asked has been closed.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? timeoutMs);
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort, { once: true });

    const transportError = (cause: unknown) => {
      if (timedOut) return new ApiError('timeout', { cause });
      if (signal?.aborted) return new ApiError('aborted', { cause });
      return new ApiError('network', { cause });
    };

    try {
      let response: Response;
      let text: string;
      try {
        response = await (fetchFn ?? fetch)(`${baseUrl}${path}`, {
          method,
          headers: {
            Accept: 'application/json',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...headers,
          },
          body: body === undefined ? null : JSON.stringify(body),
          signal: controller.signal,
        });
        text = await response.text();
      } catch (cause) {
        throw transportError(cause);
      }

      // The reply should be JSON, but an error page may not be.
      let data: unknown;
      let parseError: unknown;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (cause) {
          parseError = cause;
        }
      }

      if (!response.ok) throw new ApiError('http', { status: response.status, body: data });
      if (parseError) {
        throw new ApiError('invalid-response', { status: response.status, cause: parseError });
      }
      return data;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  };
}
