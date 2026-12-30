// Pretend backend. Table codes: demo, demo-closed, demo-inactive.
import type { TableSession } from '../lib/api/schemas';
import { sampleMenu, sampleRestaurant } from './sampleData';

export const MOCK_BASE_URL = '/api';
const SESSION_HOURS = 4;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const failure = (status: number, code: string) =>
  json({ error: { code, message: 'Mock backend error', details: {} } }, status);

// The session ID follows from the table code, so it survives a page refresh.
const sessions: Record<string, { sessionId: string; acceptingOrders: boolean }> = {
  demo: { sessionId: 'session-demo', acceptingOrders: true },
  'demo-closed': { sessionId: 'session-closed', acceptingOrders: false },
};

function startSession(tableToken: unknown): Response {
  if (tableToken === 'demo-inactive') return failure(409, 'TABLE_UNAVAILABLE');
  const found =
    typeof tableToken === 'string' && Object.hasOwn(sessions, tableToken)
      ? sessions[tableToken]
      : undefined;
  if (!found) return failure(404, 'TABLE_CODE_INVALID');

  const session: TableSession = {
    sessionId: found.sessionId,
    expiresAt: new Date(Date.now() + SESSION_HOURS * 3_600_000).toISOString(),
    table: { label: 'T04' },
    restaurant: { ...sampleRestaurant, acceptingOrders: found.acceptingOrders },
    paymentMethods: ['UPI', 'CARD', 'CASH'],
    limits: { maxQuantity: 20, maxNoteLength: 200, maxInstructionsLength: 500 },
  };
  return json(session);
}

export const mockFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = url.slice(url.indexOf(`${MOCK_BASE_URL}/v1/`) + MOCK_BASE_URL.length);
  const method = init?.method ?? 'GET';

  if (method === 'POST' && path === '/v1/public/table-sessions') {
    const body = JSON.parse(String(init?.body ?? '{}')) as { tableToken?: unknown };
    return startSession(body.tableToken);
  }

  const menu = /^\/v1\/public\/table-sessions\/([^/]+)\/menu$/.exec(path);
  if (method === 'GET' && menu) {
    const known = Object.values(sessions).some((session) => session.sessionId === menu[1]);
    return known ? json(sampleMenu) : failure(404, 'NOT_FOUND');
  }

  return failure(404, 'NOT_FOUND');
};
