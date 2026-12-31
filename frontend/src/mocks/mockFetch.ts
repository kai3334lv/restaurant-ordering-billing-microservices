// Pretend backend. Table codes: demo, demo-closed, demo-inactive, and any table the owner adds.
import type { TableSession } from '../lib/api/schemas';
import { adminRequest } from './mockAdmin';
import { google, logout, me, reward, sendCode, verifyCode } from './mockAuth';
import { cancelPayment, findBill, listBills, startPayment } from './mockBills';
import { kitchenRequest } from './mockKitchen';
import { displayRequest } from './mockDisplay';
import { currentMenu } from './mockMenu';
import { cancelOrder, createOrder, findOrder, limits, listOrders, quote } from './mockOrders';
import { ownerRequest } from './mockOwner';
import { Refusal } from './mockRefusal';
import { restaurant, visitById, visitFor } from './mockRestaurant';
import type { Reply } from './mockRoutes';
import { deviceMe, pairDevice, requireStaff, staffLogin, staffLogout, staffMe } from './mockStaff';
import { sampleIsOff } from './mockStore';

export const MOCK_BASE_URL = '/api';
const SESSION_HOURS = 4;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const failure = (status: number, code: string, details: object = {}) =>
  json({ error: { code, message: 'Mock backend error', details } }, status);

function startSession(tableToken: unknown): Response {
  if (tableToken === 'demo-inactive') return failure(409, 'TABLE_UNAVAILABLE');
  const visit = typeof tableToken === 'string' ? visitFor(tableToken) : undefined;
  if (!visit) return failure(404, 'TABLE_CODE_INVALID');
  if (sampleIsOff()) return failure(409, 'RESTAURANT_UNAVAILABLE');

  // The session ID follows from the table code, so it survives a page refresh.
  const session: TableSession = {
    sessionId: visit.sessionId,
    expiresAt: new Date(Date.now() + SESSION_HOURS * 3_600_000).toISOString(),
    table: { label: visit.tableLabel },
    restaurant: { ...restaurant(), acceptingOrders: visit.acceptingOrders },
    paymentMethods: ['UPI', 'CARD', 'CASH'],
    limits,
  };
  return json(session);
}

/** Everything under one visit: menu, quote, orders, bills and payments. */
function customer(method: string, sessionId: string, path: string, init?: RequestInit): Response {
  const visit = visitById(sessionId);
  if (!visit) return failure(404, 'NOT_FOUND');
  if (sampleIsOff()) return failure(409, 'RESTAURANT_UNAVAILABLE');
  const rawBody = String(init?.body ?? '{}');

  if (method === 'GET' && path === 'menu') return json(currentMenu());
  if (method === 'GET' && path === 'reward') return json(reward());
  if (method === 'POST' && path === 'quote') {
    return json(quote((JSON.parse(rawBody) as { items?: unknown }).items));
  }
  if (method === 'POST' && path === 'orders') {
    const key = new Headers(init?.headers).get('Idempotency-Key');
    return json(createOrder(visit, key, rawBody), 201);
  }
  if (method === 'GET' && path === 'orders') return json(listOrders(sessionId));
  const order = /^orders\/([^/]+)$/.exec(path);
  if (method === 'GET' && order) return json(findOrder(sessionId, order[1]!));
  const cancel = /^orders\/([^/]+)\/cancel$/.exec(path);
  if (method === 'POST' && cancel) {
    const { expectedVersion } = JSON.parse(rawBody) as { expectedVersion?: unknown };
    return json(cancelOrder(sessionId, cancel[1]!, expectedVersion));
  }
  if (method === 'GET' && path === 'bills') return json(listBills(sessionId));
  const bill = /^bills\/([^/]+)$/.exec(path);
  if (method === 'GET' && bill) return json(findBill(sessionId, bill[1]!));
  const pay = /^bills\/([^/]+)\/payments$/.exec(path);
  if (method === 'POST' && pay) {
    const key = new Headers(init?.headers).get('Idempotency-Key');
    return json(startPayment(sessionId, pay[1]!, key, rawBody), 201);
  }
  const abandon = /^payments\/([^/]+)\/cancel$/.exec(path);
  if (method === 'POST' && abandon) return json(cancelPayment(sessionId, abandon[1]!));

  return failure(404, 'NOT_FOUND');
}

function auth(method: string, path: string, init?: RequestInit): Response {
  const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
  if (method === 'GET' && path === 'me') return json(me());
  if (method !== 'POST') return failure(404, 'NOT_FOUND');
  if (path === 'otp') {
    sendCode(body.phone);
    return new Response(null, { status: 204 });
  }
  if (path === 'otp/verify') return json(verifyCode(body.phone, body.code));
  if (path === 'google') return json(google(body.credential));
  if (path === 'logout') return json(logout());
  return failure(404, 'NOT_FOUND');
}

/** Staff sign-in and screen pairing. */
function staffAccess(method: string, path: string, init?: RequestInit): Response {
  const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
  const [route, query] = path.split('?');
  if (method === 'GET' && route === 'staff/me') return json(staffMe());
  if (method === 'GET' && route === 'devices/me') {
    return json(deviceMe(new URLSearchParams(query).get('kind')));
  }
  if (method !== 'POST') return failure(404, 'NOT_FOUND');
  if (route === 'staff/login') return json(staffLogin(body));
  if (route === 'staff/logout') {
    staffLogout();
    return new Response(null, { status: 204 });
  }
  if (route === 'devices/pair') return json(pairDevice(body), 201);
  return failure(404, 'NOT_FOUND');
}

const reply = ({ status, data }: Reply) =>
  data === undefined ? new Response(null, { status }) : json(data, status);

export const mockFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const path = url.slice(url.indexOf(`${MOCK_BASE_URL}/v1/`) + MOCK_BASE_URL.length);
  const method = init?.method ?? 'GET';

  try {
    if (method === 'POST' && path === '/v1/public/table-sessions') {
      const body = JSON.parse(String(init?.body ?? '{}')) as { tableToken?: unknown };
      return startSession(body.tableToken);
    }
    const match = /^\/v1\/public\/table-sessions\/([^/]+)\/(.+)$/.exec(path);
    if (match) return customer(method, match[1]!, match[2]!, init);
    if (path.startsWith('/v1/public/auth/')) {
      return auth(method, path.slice('/v1/public/auth/'.length), init);
    }
    if (/^\/v1\/(staff|devices)\//.test(path)) {
      return staffAccess(method, path.slice('/v1/'.length), init);
    }
    const staff = /^\/v1\/(owner|kitchen|display|admin)\/(.+)$/.exec(path);
    if (staff) {
      requireStaff(staff[1]!, method, staff[2]!);
      const handlers = {
        owner: ownerRequest,
        kitchen: kitchenRequest,
        display: displayRequest,
        admin: adminRequest,
      };
      const handle = handlers[staff[1] as keyof typeof handlers];
      const key = new Headers(init?.headers).get('Idempotency-Key');
      return reply(handle(method, staff[2]!, String(init?.body ?? '{}'), key));
    }
    return failure(404, 'NOT_FOUND');
  } catch (error) {
    if (error instanceof Refusal) return failure(error.status, error.code, error.details);
    throw error;
  }
};
