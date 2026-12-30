// What the owner can ask for. A real backend must require the owner to be signed in, and must
// only ever show them their own restaurant.
import type { OwnerBill, OwnerOrder } from '../lib/api/schemas';
import { collectBill, listBills, refund } from './mockBills';
import { announce } from './mockEvents';
import {
  createCategory,
  createDish,
  ownerMenu,
  removeDish,
  setDishOnToday,
  updateDish,
} from './mockMenu';
import { cancelOrder } from './mockOrders';
import { Refusal } from './mockRefusal';
import {
  createStaff,
  createTable,
  removeStaff,
  removeTable,
  saveSettings,
  settings,
  staff,
  tables,
} from './mockRestaurant';
import { changeState, readState } from './mockStore';

/** Newest first. */
function orders(): { orders: OwnerOrder[] } {
  const { orders, hurried } = readState();
  return {
    orders: orders.map((order) => ({ ...order, hurriedAt: hurried[order.id] ?? null })).reverse(),
  };
}

function storedOrder(orderId: string) {
  const order = readState().orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new Refusal(404, 'NOT_FOUND');
  return order;
}

function allBills(): (OwnerBill & { sessionId: string })[] {
  const { orders } = readState();
  return [...new Set(orders.map((order) => order.sessionId))]
    .flatMap((sessionId) =>
      listBills(sessionId).bills.map((bill) => ({
        ...bill,
        sessionId,
        tableLabel: orders.find((order) => order.id === bill.orderIds[0])?.tableLabel ?? '',
      })),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function onBill(billId: string, act: (sessionId: string, billId: string) => void) {
  const bill = allBills().find((candidate) => candidate.id === billId);
  if (!bill) throw new Refusal(404, 'NOT_FOUND');
  act(bill.sessionId, billId);
}

type Reply = { status: number; data?: unknown };
type Body = Record<string, unknown>;
type Handler = (id: string, body: Body) => unknown;

/** One line per thing the owner can do. `:id` matches one part of the address. */
const routes: [string, string, Handler][] = [
  ['GET', 'orders', () => orders()],
  [
    'POST',
    'orders/:id/hurry',
    (id) => {
      const order = storedOrder(id);
      changeState((state) => void (state.hurried[order.id] = new Date().toISOString()));
    },
  ],
  [
    'POST',
    'orders/:id/cancel',
    (id, body) => {
      const { sessionId } = storedOrder(id);
      const reason = 'Cancelled by the restaurant.';
      const { version } = cancelOrder(sessionId, id, body.expectedVersion, reason);
      announce({ type: 'order.updated', orderId: id, version }, sessionId);
    },
  ],
  ['GET', 'bills', () => ({ bills: allBills() })],
  ['POST', 'bills/:id/collect', (id) => onBill(id, collectBill)],
  ['POST', 'bills/:id/refund', (id) => onBill(id, refund)],
  ['GET', 'menu', () => ownerMenu()],
  ['POST', 'categories', (_, body) => createCategory(body.name)],
  ['POST', 'dishes', (_, body) => createDish(body)],
  ['PUT', 'dishes/:id', (id, body) => updateDish(id, body)],
  ['PUT', 'dishes/:id/today', (id, body) => setDishOnToday(id, body.onToday)],
  ['DELETE', 'dishes/:id', (id) => removeDish(id)],
  ['GET', 'tables', () => ({ tables: tables() })],
  ['POST', 'tables', (_, body) => createTable(body.label)],
  ['DELETE', 'tables/:id', (id) => removeTable(id)],
  ['GET', 'settings', () => settings()],
  ['PUT', 'settings', (_, body) => saveSettings(body)],
  ['GET', 'staff', () => ({ staff: staff() })],
  ['POST', 'staff', (_, body) => createStaff(body)],
  ['DELETE', 'staff/:id', (id) => removeStaff(id)],
];

export function ownerRequest(method: string, path: string, rawBody: string): Reply {
  for (const [wanted, pattern, handle] of routes) {
    const match = new RegExp(`^${pattern.replace(':id', '([^/]+)')}$`).exec(path);
    if (method !== wanted || !match) continue;
    const data = handle(decodeURIComponent(match[1] ?? ''), JSON.parse(rawBody) as Body);
    if (data === undefined) return { status: 204 };
    return { status: method === 'POST' ? 201 : 200, data };
  }
  throw new Refusal(404, 'NOT_FOUND');
}
