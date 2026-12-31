// Reads settings from the environment. The only setting so far is the backend address.

export interface AppConfig {
  /** Address of the API gateway without a trailing slash, or null while there is no backend. */
  apiBaseUrl: string | null;
}

export function readConfig(env: {
  VITE_API_BASE_URL?: string | undefined;
  /** True for the built app that customers use. */
  PROD?: boolean;
}): AppConfig {
  const raw = env.VITE_API_BASE_URL?.trim();
  if (!raw) return { apiBaseUrl: null };

  // Accept a path such as /api, or a full http(s) address. Reject anything else.
  // Browsers read a backslash as a slash, which could turn a path into another website.
  const isPath = raw.startsWith('/') && !raw.startsWith('//');
  if (raw.includes('\\') || (!isPath && !/^https?:\/\/[^/]/.test(raw))) {
    throw new Error('VITE_API_BASE_URL must be an http(s) address or a path such as /api');
  }
  // Plain http can be read and changed on the way, so only a developer's own computer may use it.
  if (
    env.PROD &&
    raw.startsWith('http:') &&
    !/^http:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(raw)
  ) {
    throw new Error('VITE_API_BASE_URL must start with https:// on the live site');
  }
  return { apiBaseUrl: raw.replace(/\/+$/, '') };
}
