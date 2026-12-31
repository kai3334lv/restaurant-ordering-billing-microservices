// Pretend prices and orders.
import { cartItemSchema, type CartItem, type Menu, type NewOrder } from '../lib/api/schemas';
import { remaining, REWARD, signedInEmail } from './mockAuth';
import { changeBill, findBill, flagRefund, openBillId } from './mockBills';
import { announce } from './mockEvents';
import { currentMenu } from './mockMenu';
import { Refusal } from './mockRefusal';
import { changeState, readState } from './mockStore';

export const limits = { maxQuantity: 20, maxNoteLength: 200, maxInstructionsLength: 500 };

export interface Visit {
  sessionId: string;
  tableLabel: string;
  acceptingOrders: boolean;
}
/** An invented tax rate, only so that the screens have a tax line to show. */
const TAX_PERCENT = 5;

function priceLine(menu: Menu, item: CartItem) {
  const dish = menu.items.find((candidate) => candidate.id === item.menuItemId);
  if (!dish?.available) throw new Refusal(409, 'ITEM_UNAVAILABLE', { ids: [item.menuItemId] });

  const all = dish.optionGroups.flatMap((group) => group.options);
  const chosen = item.optionIds.map((id) => {
    const option = all.find((candidate) => candidate.id === id);
    if (!option?.available) throw new Refusal(409, 'ITEM_UNAVAILABLE', { ids: [id] });
    return option;
  });

  const broken = dish.optionGroups.filter((group) => {
    const count = group.options.filter((option) => item.optionIds.includes(option.id)).length;
    return count < group.minSelect || count > group.maxSelect;
  });
  if (broken.length > 0) {
    throw new Refusal(422, 'INVALID_OPTIONS', { groupIds: broken.map((group) => group.id) });
  }
  if (item.quantity > limits.maxQuantity || item.note.length > limits.maxNoteLength) {
    throw new Refusal(400, 'VALIDATION_FAILED');
  }

  const unitPrice = chosen.reduce((sum, option) => sum + option.priceDelta, dish.price);
  return {
    menuItemId: dish.id,
    name: dish.name,
    quantity: item.quantity,
    unitPrice,
    options: chosen.map(({ name, priceDelta }) => ({ name, priceDelta })),
    note: item.note,
    lineTotal: unitPrice * item.quantity,
  };
}

export function quote(items: unknown) {
  const parsed = cartItemSchema.array().min(1).safeParse(items);
  if (!parsed.success) throw new Refusal(400, 'VALIDATION_FAILED');

  const menu = currentMenu();
  const lines = parsed.data.map((item) => priceLine(menu, item));
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  // The discount comes off the food, and tax is worked out on what is left.
  const email = signedInEmail();
  const off = email && remaining(email) > 0 ? Math.round((subtotal * REWARD.percent) / 100) : 0;
  const tax = Math.round(((subtotal - off) * TAX_PERCENT) / 100);
  return {
    lines,
    subtotal,
    discounts: off ? [{ name: `${REWARD.percent}% sign-in discount`, amount: off }] : [],
    charges: [],
    taxes: [{ name: 'Sample tax', amount: tax, includedInPrices: false }],
    total: subtotal - off + tax,
  };
}

export function createOrder(
  { sessionId, tableLabel, acceptingOrders }: Visit,
  key: string | null,
  rawBody: string,
) {
  if (!key) throw new Refusal(400, 'VALIDATION_FAILED');

  const state = readState();
  const used = state.keys[`${sessionId}:${key}`];
  if (used) {
    if (used.body !== rawBody) throw new Refusal(422, 'IDEMPOTENCY_KEY_REUSED');
    return state.orders.find((order) => order.id === used.resultId);
  }

  if (!acceptingOrders) throw new Refusal(409, 'RESTAURANT_CLOSED');
  const body = JSON.parse(rawBody) as Partial<NewOrder>;
  const instructions = String(body.specialInstructions ?? '');
  if (instructions.length > limits.maxInstructionsLength) {
    throw new Refusal(400, 'VALIDATION_FAILED');
  }
  const priced = quote(body.items);
  if (priced.total !== body.expectedTotal) {
    throw new Refusal(409, 'PRICE_CHANGED', { quote: priced });
  }

  const number = 101 + state.orders.length;
  const billId = openBillId(state, sessionId);
  const order = {
    ...priced,
    ...(priced.discounts.length > 0 && { rewardTo: signedInEmail()! }),
    sessionId,
    id: `order-${number}`,
    orderNumber: number,
    tableLabel,
    status: 'PLACED' as const,
    // A copied table code must not send food to the kitchen: staff look at the table first.
    needsConfirmation: !state.confirmedBills.includes(billId),
    statusReason: null,
    estimatedReadyAt: null,
    specialInstructions: instructions,
    billId,
    version: 1,
    createdAt: new Date().toISOString(),
  };
  changeState((next) => {
    next.orders.push(order);
    next.keys[`${sessionId}:${key}`] = { body: rawBody, resultId: order.id };
  });
  // The bill now has one more order on it.
  changeBill(sessionId, order.billId, () => {});
  return order;
}

type StoredOrder = ReturnType<typeof readState>['orders'][number];

export const isWaitingForStaff = (order: StoredOrder) =>
  order.status === 'PLACED' && order.needsConfirmation;

/** Staff have seen who is at the table: every waiting order of that visit goes to the kitchen. */
export function confirmVisit(orderId: string, expectedVersion?: unknown) {
  const order = readState().orders.find((candidate) => candidate.id === orderId);
  if (!order) throw new Refusal(404, 'NOT_FOUND');
  const stale = expectedVersion !== undefined && order.version !== expectedVersion;
  if (stale || !isWaitingForStaff(order)) throw new Refusal(409, 'VERSION_CONFLICT');

  const released: StoredOrder[] = [];
  changeState((state) => {
    state.confirmedBills.push(order.billId);
    state.orders = state.orders.map((other) => {
      if (other.billId !== order.billId || !isWaitingForStaff(other)) return other;
      const next = { ...other, needsConfirmation: false, version: other.version + 1 };
      released.push(next);
      return next;
    });
  });
  for (const { id, version, sessionId } of released) {
    announce({ type: 'order.updated', orderId: id, version }, sessionId);
  }
}

/** For tests that are about something else: this visit needs no confirming. */
export function visitAlreadyConfirmed(sessionId = 'session-demo') {
  changeState((state) => void state.confirmedBills.push(openBillId(state, sessionId)));
}

export function findOrder(sessionId: string, orderId: string) {
  const order = readState().orders.find(
    (candidate) => candidate.id === orderId && candidate.sessionId === sessionId,
  );
  if (!order) throw new Refusal(404, 'NOT_FOUND');
  return order;
}

export const listOrders = (sessionId: string) => ({
  orders: readState().orders.filter((order) => order.sessionId === sessionId),
});

/** Allowed only before the kitchen accepts, and only if the screen's copy is up to date. */
export function cancelOrder(
  sessionId: string,
  orderId: string,
  expectedVersion: unknown,
  reason = 'Cancelled by you.',
) {
  const order = findOrder(sessionId, orderId);
  if (order.status !== 'PLACED') throw new Refusal(409, 'ORDER_NOT_CANCELLABLE');
  if (order.version !== expectedVersion) throw new Refusal(409, 'VERSION_CONFLICT');
  // An order cannot be taken off a bill while that bill is being paid.
  if (findBill(sessionId, order.billId).status === 'PENDING') {
    throw new Refusal(409, 'PAYMENT_ALREADY_PENDING');
  }

  const cancelled = {
    ...order,
    status: 'CANCELLED' as const,
    statusReason: reason,
    version: order.version + 1,
  };
  changeState((state) => {
    state.orders = state.orders.map((other) => (other.id === orderId ? cancelled : other));
  });
  flagRefund(sessionId, order.billId, order.id, order.total);
  changeBill(sessionId, order.billId, () => {});
  return cancelled;
}
