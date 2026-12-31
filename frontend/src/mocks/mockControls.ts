// The test buttons: they act as the kitchen and the staff.
import type { Bill, OrderStatus } from '../lib/api/schemas';
import { changeBill, finishPayment, flagRefund, listBills } from './mockBills';
import { announce } from './mockEvents';
import { acceptOrder, isWaitingForStaff } from './mockOrders';
import { addPastSales } from './mockSales';
import { signInEverywhere } from './mockStaff';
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
    .orders.filter((order) => !order.needsConfirmation && qualifies(order.status))
    .at(-1)?.id;
  if (!id) return undefined;

  let changed: MockState['orders'][number] | undefined;
  changeState((state) => {
    changed = state.orders.find((order) => order.id === id);
    if (!changed) return;
    change(changed);
    changed.version += 1;
    if (changed.status === 'READY') state.readyAt[changed.id] = Date.now();
  });
  if (changed) {
    const { version, sessionId } = changed;
    announce({ type: 'order.updated', orderId: id, version }, sessionId);
  }
  return changed;
}

/** The newest bill, of any visit, that qualifies. */
function newestBill(qualifies: (bill: Bill) => boolean) {
  const sessionIds = new Set(readState().orders.map((order) => order.sessionId));
  return [...sessionIds]
    .flatMap((sessionId) => listBills(sessionId).bills.map((bill) => ({ sessionId, bill })))
    .filter(({ bill }) => qualifies(bill))
    .at(-1);
}

function finishWaitingPayment(status: 'SUCCEEDED' | 'FAILED') {
  const found = newestBill((bill) => bill.status === 'PENDING');
  if (!found) return 'No payment is waiting.';
  finishPayment(found.sessionId, found.bill.id, status);
  return status === 'SUCCEEDED' ? 'Payment confirmed.' : 'Payment failed.';
}

export const testControls = {
  // The two menu changes are silent here, as if the message had been missed.
  raisePrices() {
    changeState((state) => void (state.priceRise += 1000));
    return 'Prices raised.';
  },
  sellOutPaneerTikka() {
    changeState((state) => void (state.stock['paneer-tikka'] = false));
    return 'Paneer Tikka is sold out.';
  },
  ownerAccepts() {
    const order = readState().orders.filter(isWaitingForStaff).at(-1);
    if (!order) return 'No order is waiting to be accepted.';
    acceptOrder(order.id);
    return `Order ${order.orderNumber} accepted.`;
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
    if (!order) return 'No order waiting to be accepted.';
    flagRefund(order.sessionId, order.billId, order.id, order.total);
    changeBill(order.sessionId, order.billId, () => {});
    return `Order ${order.orderNumber} rejected.`;
  },
  // The payment provider (UPI, card) or a member of staff (cash) answers.
  confirmPayment: () => finishWaitingPayment('SUCCEEDED'),
  failPayment: () => finishWaitingPayment('FAILED'),
  refundLastPaidBill() {
    const found = newestBill((bill) => bill.status === 'PAID');
    if (!found) return 'No paid bill to refund.';
    changeBill(found.sessionId, found.bill.id, (record) => {
      record.refunds = [
        {
          amount: found.bill.total,
          status: 'SUCCEEDED',
          reference: 'SAMPLE-REFUND',
          createdAt: new Date().toISOString(),
        },
      ];
    });
    return 'Bill refunded.';
  },
  /** Ages every linked phone number, to try the one-year rule. */
  aYearPasses() {
    changeState((state) => {
      for (const link of Object.values(state.links)) {
        link.linkedAt = new Date(Date.parse(link.linkedAt) - 366 * 24 * 3_600_000).toISOString();
      }
    });
    return 'A year has passed for linked phone numbers.';
  },
  signInEverywhere,
  addPastSales,
  reset() {
    resetState();
    return 'Sample data reset. Reload the page.';
  },
};

/** What a real restaurant's menu change would send to every open phone. */
export const announceMenuChange = () => announce({ type: 'menu.updated' });
