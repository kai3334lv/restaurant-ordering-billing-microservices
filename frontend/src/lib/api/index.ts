import { readConfig } from '../../config/env';
import { createHttpClient, type RequestOptions } from './httpClient';

export { ApiError, errorCode, userMessage, type ApiErrorKind } from './errors';
export { createHttpClient, type RequestOptions } from './httpClient';

interface Transport {
  baseUrl: string;
  fetchFn: typeof fetch;
}

let override: Transport | null = null;

/** Lets the development mock and tests answer instead of the network. Pass null to undo. */
export function overrideTransport(transport: Transport | null): void {
  override = transport;
}

/**
 * The single way the app talks to the backend. Each service gets its own file in this folder
 * once its real contract exists. Configuration is read per call so that a bad value
 * shows up as an error on screen instead of a blank page.
 */
export function apiRequest(path: string, options?: RequestOptions): Promise<unknown> {
  const client = override ?? { baseUrl: readConfig(import.meta.env).apiBaseUrl };
  return createHttpClient(client)(path, options);
}
