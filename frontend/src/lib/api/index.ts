import { readConfig } from '../../config/env';
import { createHttpClient, type RequestOptions } from './httpClient';

export { ApiError, errorCode, userMessage, wasRefused, type ApiErrorKind } from './errors';
export { createHttpClient, type RequestOptions } from './httpClient';

/** The parts of the browser's `EventSource` that the app uses. */
export interface EventStream {
  /** 2 means closed for good: the browser will not reconnect by itself. */
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((message: { data: string }) => void) | null;
  onerror: (() => void) | null;
  close: () => void;
}

interface Transport {
  baseUrl: string;
  fetchFn: typeof fetch;
  openEvents?: (url: string) => EventStream;
}

let override: Transport | null = null;

/** Lets the development mock and tests answer instead of the network. Pass null to undo. */
export function overrideTransport(transport: Transport | null): void {
  override = transport;
}

/** A connection the backend can push messages down, or null if there is no way to open one. */
export function openEventStream(path: string): EventStream | null {
  if (override) return override.openEvents?.(`${override.baseUrl}${path}`) ?? null;
  const { apiBaseUrl } = readConfig(import.meta.env);
  if (!apiBaseUrl || typeof EventSource === 'undefined') return null;
  return new EventSource(`${apiBaseUrl}${path}`) as unknown as EventStream;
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
