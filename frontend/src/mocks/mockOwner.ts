// What the owner can ask for. A real backend must require the owner to be signed in, and must
// only ever show them their own restaurant.
import type { OrderStatus, OwnerBill, OwnerOrder } from '../lib/api/schemas';
import { collectBill, listBills, refund, startCounterUpi } from './mockBills';
import { announce } from './mockEvents';
import {
  createCategory,
  createDish,
  ownerMenu,
  removeDish,
  setDishOnToday,
  updateDish,
} from './mockMenu';
import { acceptOrder, cancelOrder } from './mockOrders';
import { Refusal } from './mockRefusal';
import { runRoutes, type Route } from './mockRoutes';
import { salesReport } from './mockSales';
import { createPairingCode, listDevices, removeDevice, setUpDevice } from './mockStaff';
import {
  createStaff,
  createTable,
  newTableCode,
  ownerTables,
  removeStaff,
  removeTable,
  renameTable,
  saveSettings,
  settings,
  staff,
} from './mockRestaurant';
import { changeState, readState } from './mockStore';

/** Newest first. */
function orders(): { orders: OwnerOrder[] } {
  const { orders, hurried, hurrySeen } = readState();
  return {
    orders: orders
      .map((order) => ({
        ...order,
        hurriedAt: hurried[order.id] ?? null,
        hurrySeen: order.id in hurried && hurrySeen[order.id] === hurried[order.id],
      }))
      .reverse(),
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
        // The owner also gets the reason for each refund.
        refunds: (readState().bills[bill.id]?.refunds ?? []).map((one) => ({
          ...one,
          reason: one.reason ?? null,
        })),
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

/** One line per thing the owner can do. */
const routes: Route[] = [
  ['GET', 'orders', () => orders()],
  [
    'POST',
    'orders/:id/hurry',
    (id) => {
      const order = storedOrder(id);
      changeState((state) => void (state.hurried[order.id] = new Date().toISOString()));
    },
  ],
  ['POST', 'orders/:id/accept', (id, body) => acceptOrder(id, body.expectedVersion)],
  [
    'POST',
    'orders/:id/cancel',
    (id, body) => {
      const { sessionId } = storedOrder(id);
      const reason = 'Cancelled by the restaurant.';
      // Also after accepting, as long as the kitchen has not started on it.
      const at: OrderStatus[] = ['PLACED', 'ACCEPTED'];
      const { version } = cancelOrder(sessionId, id, body.expectedVersion, reason, at);
      announce({ type: 'order.updated', orderId: id, version }, sessionId);
    },
  ],
  ['GET', 'bills', () => ({ bills: allBills() })],
  ['GET', 'reports/sales', () => salesReport()],
  ['POST', 'bills/:id/collect', (id) => onBill(id, collectBill)],
  [
    'POST',
    'bills/:id/refund',
    (id, body, key) => onBill(id, (sessionId, billId) => refund(sessionId, billId, body, key)),
  ],
  ['POST', 'bills/:id/upi', (id) => onBill(id, startCounterUpi)],
  ['GET', 'menu', () => ownerMenu()],
  ['POST', 'categories', (_, body) => createCategory(body.name)],
  ['POST', 'dishes', (_, body) => createDish(body)],
  ['PUT', 'dishes/:id', (id, body) => updateDish(id, body)],
  ['PUT', 'dishes/:id/today', (id, body) => setDishOnToday(id, body.onToday)],
  ['DELETE', 'dishes/:id', (id) => removeDish(id)],
  ['GET', 'tables', () => ({ tables: ownerTables() })],
  ['POST', 'tables', (_, body) => createTable(body.label)],
  ['PATCH', 'tables/:id', (id, body) => renameTable(id, body.label)],
  ['POST', 'tables/:id/qr', (id) => newTableCode(id)],
  ['DELETE', 'tables/:id', (id) => removeTable(id)],
  ['GET', 'settings', () => settings()],
  ['PUT', 'settings', (_, body) => saveSettings(body)],
  ['GET', 'staff', () => ({ staff: staff() })],
  ['POST', 'staff', (_, body) => createStaff(body)],
  ['DELETE', 'staff/:id', (id) => removeStaff(id)],
  ['GET', 'devices', () => ({ devices: listDevices() })],
  ['POST', 'devices', (_, body) => setUpDevice(body)],
  ['POST', 'pairing-codes', (_, body) => createPairingCode(body)],
  ['DELETE', 'devices/:id', (id) => removeDevice(id)],
];

export const ownerRequest = (
  method: string,
  path: string,
  rawBody: string,
  key: string | null = null,
) => runRoutes(routes, method, path, rawBody, key);
