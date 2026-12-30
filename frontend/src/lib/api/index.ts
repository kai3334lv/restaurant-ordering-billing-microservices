import { readConfig } from '../../config/env';
import { createHttpClient, type RequestOptions } from './httpClient';

export { ApiError, userMessage, type ApiErrorKind } from './errors';
export { createHttpClient, type RequestOptions } from './httpClient';

/**
 * The single way the app talks to the backend. Each service gets its own file in this folder
 * once its real contract exists. Configuration is read per call so that a bad value
 * shows up as an error on screen instead of a blank page.
 */
export function apiRequest(path: string, options?: RequestOptions): Promise<unknown> {
  const { apiBaseUrl } = readConfig(import.meta.env);
  return createHttpClient({ baseUrl: apiBaseUrl })(path, options);
}
