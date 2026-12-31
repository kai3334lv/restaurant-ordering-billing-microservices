// What the kitchen can ask for. A real backend must require a signed-in kitchen screen, must only
// show it its own restaurant, and must check every step as is done here.
import type { KitchenOrder, OrderStatus } from '../lib/api/schemas';
import { changeBill, findBill, flagRefund } from './mockBills';
import { announce } from './mockEvents';
import { currentMenu } from './mockMenu';
import { Refusal } from './mockRefusal';
import { runRoutes, type Body, type Route } from './mockRoutes';
import { changeState, readState, type MockState } from './mockStore';

export const UNDO_MS = 2 * 60_000;
const MAX_MINUTES = 180;

const next: Record<OrderStatus, OrderStatus[]> = {
  // The owner or manager accepts on the dashboard: the kitchen has no say before that.
  PLACED: [],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['SERVED'],
  SERVED: [],
  CANCELLED: [],
};

type StoredOrder = MockState['orders'][number];

function undoTarget(state: MockState, order: StoredOrder): OrderStatus | null {
  const step = state.lastStep[order.id];
  return step && step.to === order.status && Date.now() - step.at < UNDO_MS ? step.from : null;
}

/** Oldest first, as the kitchen cooks them. No prices leave this function. */
function orders(): { orders: KitchenOrder[] } {
  const state = readState();
  return {
    // The kitchen hears nothing of an order until the dashboard has accepted it, which is when it
    // gets a ready time.
    orders: state.orders.flatMap((order) => {
      if (order.estimatedReadyAt === null) return [];
      const hurried = state.hurried[order.id];
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        tableLabel: order.tableLabel,
        status: order.status,
        lines: order.lines.map((line) => ({
          name: line.name,
          quantity: line.quantity,
          options: line.options.map((option) => option.name),
          note: line.note,
        })),
        specialInstructions: order.specialInstructions,
        createdAt: order.createdAt,
        estimatedReadyAt: order.estimatedReadyAt,
        version: order.version,
        hurriedAt: hurried && state.hurrySeen[order.id] !== hurried ? hurried : null,
        undoTo: undoTarget(state, order),
      };
    }),
  };
}

function storedOrder(orderId: string): StoredOrder {
  const order = readState().orders.find((candidate) => candidate.id === orderId);
  if (!order || order.estimatedReadyAt === null) throw new Refusal(404, 'NOT_FOUND');
  return order;
}

/** Another screen may have changed the order since this one loaded it. */
function currentOrder(orderId: string, expectedVersion: unknown): StoredOrder {
  const order = storedOrder(orderId);
  if (order.version !== expectedVersion) throw new Refusal(409, 'VERSION_CONFLICT');
  return order;
}

function readyAt(minutes: unknown): string {
  if (typeof minutes !== 'number' || !(minutes >= 1 && minutes <= MAX_MINUTES)) {
    throw new Refusal(400, 'VALIDATION_FAILED');
  }
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

/** Saves an order and tells the screens that are open. */
function save(order: StoredOrder, also: (state: MockState) => void = () => {}) {
  const saved = { ...order, version: order.version + 1 };
  changeState((state) => {
    state.orders = state.orders.map((other) => (other.id === saved.id ? saved : other));
    also(state);
  });
  announce({ type: 'order.updated', orderId: saved.id, version: saved.version }, saved.sessionId);
}

function changeStatus(orderId: string, body: Body): void {
  const order = currentOrder(orderId, body.expectedVersion);
  const to = body.to as OrderStatus;

  if (to === undoTarget(readState(), order)) {
    save({ ...order, status: to }, (state) => delete state.lastStep[order.id]);
    return;
  }
  if (!next[order.status].includes(to)) throw new Refusal(409, 'INVALID_TRANSITION');

  const changed: StoredOrder = { ...order, status: to };
  const cancelled = to === 'CANCELLED';
  if (cancelled) {
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (!reason || reason.length > 200) throw new Refusal(400, 'VALIDATION_FAILED');
    if (findBill(order.sessionId, order.billId).status === 'PENDING') {
      throw new Refusal(409, 'PAYMENT_ALREADY_PENDING');
    }
    changed.statusReason = reason;
  }

  save(changed, (state) => {
    if (to === 'READY') state.readyAt[order.id] = Date.now();
    // Cancelling cannot be undone: the customer has been told, and money may be going back.
    if (cancelled) delete state.lastStep[order.id];
    else state.lastStep[order.id] = { from: order.status, to, at: Date.now() };
  });
  if (cancelled) {
    flagRefund(order.sessionId, order.billId, order.id, order.total);
    changeBill(order.sessionId, order.billId, () => {});
  }
}

function setReadyIn(orderId: string, body: Body): void {
  const order = currentOrder(orderId, body.expectedVersion);
  if (order.status !== 'ACCEPTED' && order.status !== 'PREPARING') {
    throw new Refusal(409, 'INVALID_TRANSITION');
  }
  save({ ...order, estimatedReadyAt: readyAt(body.minutes) });
}

function setAvailable(dishId: string, available: unknown): void {
  const known = currentMenu().items.some((dish) => dish.id === dishId);
  if (!known) throw new Refusal(404, 'NOT_FOUND');
  if (typeof available !== 'boolean') throw new Refusal(400, 'VALIDATION_FAILED');
  changeState((state) => void (state.stock[dishId] = available));
  announce({ type: 'menu.updated' });
}

const routes: Route[] = [
  ['GET', 'orders', () => orders()],
  ['POST', 'orders/:id/status', changeStatus],
  ['PUT', 'orders/:id/eta', setReadyIn],
  [
    'POST',
    'orders/:id/seen',
    (id) => {
      const order = storedOrder(id);
      changeState((state) => {
        const hurried = state.hurried[order.id];
        if (hurried) state.hurrySeen[order.id] = hurried;
      });
    },
  ],
  [
    'GET',
    'dishes',
    () => ({
      dishes: currentMenu().items.map(({ id, name, diet, available }) => ({
        id,
        name,
        diet,
        available,
      })),
    }),
  ],
  ['PUT', 'dishes/:id/available', (id, body) => setAvailable(id, body.available)],
];

export const kitchenRequest = (method: string, path: string, rawBody: string) =>
  runRoutes(routes, method, path, rawBody);
