// The test buttons: they act as the kitchen and the staff.
import type { OrderStatus } from '../lib/api/schemas';
import { announce } from './mockEvents';
import { changeState, readState, resetState, type MockState } from './mockStore';

const PREPARATION_MINUTES = 15;

const nextStage: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: 'ACCEPTED',
  ACCEPTED: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
};

/** Changes the newest order that qualifies and tells that customer's phone. */
function changeNewestOrder(
  qualifies: (status: OrderStatus) => boolean,
  change: (order: MockState['orders'][number]) => void,
) {
  const id = readState()
    .orders.filter((order) => qualifies(order.status))
    .at(-1)?.id;
  if (!id) return undefined;

  let changed: MockState['orders'][number] | undefined;
  changeState((state) => {
    changed = state.orders.find((order) => order.id === id);
    if (!changed) return;
    change(changed);
    changed.version += 1;
  });
  if (changed) {
    const { version, sessionId } = changed;
    announce({ type: 'order.updated', orderId: id, version }, sessionId);
  }
  return changed;
}

export const testControls = {
  // The two menu changes are silent here, as if the message had been missed.
  raisePrices() {
    changeState((state) => void (state.priceRise += 1000));
    return 'Prices raised.';
  },
  sellOutPaneerTikka() {
    changeState((state) => void state.soldOut.push('paneer-tikka'));
    return 'Paneer Tikka is sold out.';
  },
  kitchenMovesOn() {
    const order = changeNewestOrder(
      (status) => nextStage[status] !== undefined,
      (target) => {
        target.status = nextStage[target.status] ?? target.status;
        if (target.status === 'ACCEPTED') {
          const ready = Date.now() + PREPARATION_MINUTES * 60_000;
          target.estimatedReadyAt = new Date(ready).toISOString();
        }
      },
    );
    return order
      ? `Order ${order.orderNumber} is now ${order.status.toLowerCase()}.`
      : 'No order to move on.';
  },
  kitchenRejects() {
    const order = changeNewestOrder(
      (status) => status === 'PLACED',
      (target) => {
        target.status = 'REJECTED';
        target.statusReason = 'The kitchen is out of an ingredient.';
      },
    );
    return order ? `Order ${order.orderNumber} rejected.` : 'No order waiting to be accepted.';
  },
  reset() {
    resetState();
    return 'Sample data reset. Reload the page.';
  },
};

/** What a real restaurant's menu change would send to every open phone. */
export const announceMenuChange = () => announce({ type: 'menu.updated' });
