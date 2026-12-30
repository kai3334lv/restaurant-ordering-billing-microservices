export interface AppConfig {
  /** Address of the API gateway without a trailing slash, or null while there is no backend. */
  apiBaseUrl: string | null;
}

export function readConfig(env: { VITE_API_BASE_URL?: string | undefined }): AppConfig {
  const raw = env.VITE_API_BASE_URL?.trim();
  if (!raw) return { apiBaseUrl: null };

  const isPath = raw.startsWith('/') && !raw.startsWith('//');
  if (!isPath && !/^https?:\/\/[^/]/.test(raw)) {
    throw new Error('VITE_API_BASE_URL must be an http(s) address or a path such as /api');
  }
  return { apiBaseUrl: raw.replace(/\/+$/, '') };
}
