// Matches a pretend request to the line that handles it.
import { Refusal } from './mockRefusal';

export type Body = Record<string, unknown>;
/** Method, address (`:id` matches one part of it) and what to do. */
export type Route = [string, string, (id: string, body: Body) => unknown];
export type Reply = { status: number; data?: unknown };

export function runRoutes(routes: Route[], method: string, path: string, rawBody: string): Reply {
  for (const [wanted, pattern, handle] of routes) {
    const match = new RegExp(`^${pattern.replace(':id', '([^/]+)')}$`).exec(path);
    if (method !== wanted || !match) continue;
    const data = handle(decodeURIComponent(match[1] ?? ''), JSON.parse(rawBody) as Body);
    if (data === undefined) return { status: 204 };
    return { status: method === 'POST' ? 201 : 200, data };
  }
  throw new Refusal(404, 'NOT_FOUND');
}
