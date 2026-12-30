// Reads settings from the environment. The only setting so far is the backend address.

export interface AppConfig {
  /** Address of the API gateway without a trailing slash, or null while there is no backend. */
  apiBaseUrl: string | null;
}

export function readConfig(env: { VITE_API_BASE_URL?: string | undefined }): AppConfig {
  const raw = env.VITE_API_BASE_URL?.trim();
  if (!raw) return { apiBaseUrl: null };

  // Accept a path such as /api, or a full http(s) address. Reject anything else.
  const isPath = raw.startsWith('/') && !raw.startsWith('//');
  if (!isPath && !/^https?:\/\/[^/]/.test(raw)) {
    throw new Error('VITE_API_BASE_URL must be an http(s) address or a path such as /api');
  }
  return { apiBaseUrl: raw.replace(/\/+$/, '') };
}
