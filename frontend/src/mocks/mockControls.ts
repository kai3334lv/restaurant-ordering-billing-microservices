// The test buttons: they act as the kitchen and the staff.
import type { Bill, OrderStatus } from '../lib/api/schemas';
import { changeBill, finishPayment, flagRefund, listBills } from './mockBills';
import { announce } from './mockEvents';
import { currentMenu } from './mockMenu';
import { acceptOrder, createOrder, quote } from './mockOrders';
import { restaurant, tables, visitFor } from './mockRestaurant';
import { addPastSales } from './mockSales';
import { signInEverywhere } from './mockStaff';
import { changeState, readState, resetState, type MockState } from './mockStore';

const nextStage: Partial<Record<OrderStatus, OrderStatus>> = {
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
  /** For trying a screen on one device, such as the app on an iPhone's home screen. */
  tableOrders() {
    if (!restaurant().acceptingOrders) return 'The restaurant is not taking orders.';
    const dish = currentMenu().items.find(
      (item) => item.available && item.optionGroups.every((group) => group.minSelect === 0),
    );
    if (!dish) return 'Nothing on the menu can be ordered.';
    const items = [{ menuItemId: dish.id, quantity: 1, optionIds: [], note: '' }];
    // Each press is the next table's turn.
    const all = tables();
    const table = all[readState().orders.length % all.length];
    if (!table) return 'There are no tables.';
    const visit = visitFor(table.token)!;
    const body = { items, specialInstructions: '', expectedTotal: quote(items).total };
    const key = `test-${Date.now()}-${readState().orders.length}`;
    const order = createOrder(visit, key, JSON.stringify(body))!;
    return `Order ${order.orderNumber} placed at table ${table.label}.`;
  },
  ownerAccepts() {
    const order = readState()
      .orders.filter((candidate) => candidate.status === 'PLACED')
      .at(-1);
    if (!order) return 'No order is waiting to be accepted.';
    acceptOrder(order.id);
    return `Order ${order.orderNumber} accepted.`;
  },
  kitchenMovesOn() {
    const order = changeNewestOrder(
      (status) => nextStage[status] !== undefined,
      (target) => void (target.status = nextStage[target.status] ?? target.status),
    );
    return order
      ? `Order ${order.orderNumber} is now ${order.status.toLowerCase()}.`
      : 'No order to move on.';
  },
  kitchenCancels() {
    const order = changeNewestOrder(
      (status) => status === 'ACCEPTED' || status === 'PREPARING',
      (target) => {
        target.status = 'CANCELLED';
        target.statusReason = 'The kitchen is out of an ingredient.';
      },
    );
    if (!order) return 'No order in the kitchen to cancel.';
    flagRefund(order.sessionId, order.billId, order.id, order.total);
    changeBill(order.sessionId, order.billId, () => {});
    return `Order ${order.orderNumber} cancelled.`;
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
