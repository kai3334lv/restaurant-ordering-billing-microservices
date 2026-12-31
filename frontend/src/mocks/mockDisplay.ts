// What the dining-area TV can ask for. No prices, notes or anything about the customer leaves
// here: a real backend must hold to the same.
import type { OrderStatus, TvOrder } from '../lib/api/schemas';
import { runRoutes, type Route } from './mockRoutes';
import { readState } from './mockStore';

/** A ready order leaves the TV when it is served, or after this long. */
export const TV_READY_MS = 15 * 60_000;

const shown: Partial<Record<OrderStatus, TvOrder['status']>> = {
  PLACED: 'PLACED',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
};

/** Oldest first, so that a card keeps its place. */
function board(): { orders: TvOrder[] } {
  const { orders, readyAt } = readState();
  return {
    orders: orders.flatMap((order) => {
      const status = shown[order.status];
      const readySince = readyAt[order.id] ?? Date.parse(order.createdAt);
      if (order.needsConfirmation) return [];
      if (!status || (status === 'READY' && Date.now() - readySince >= TV_READY_MS)) return [];
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        tableLabel: order.tableLabel,
        status,
        estimatedReadyAt: order.estimatedReadyAt,
        lines: order.lines.map(({ name, quantity }) => ({ name, quantity })),
      };
    }),
  };
}

const routes: Route[] = [['GET', 'board', () => board()]];

export const displayRequest = (method: string, path: string, rawBody: string) =>
  runRoutes(routes, method, path, rawBody);
