// Pretend prices and orders.
import { cartItemSchema, type CartItem, type Menu, type NewOrder } from '../lib/api/schemas';
import { changeBill, findBill, flagRefund, openBillId } from './mockBills';
import { Refusal } from './mockRefusal';
import { changeState, readState } from './mockStore';
import { sampleMenu } from './sampleData';

export const limits = { maxQuantity: 20, maxNoteLength: 200, maxInstructionsLength: 500 };
/** An invented tax rate, only so that the screens have a tax line to show. */
const TAX_PERCENT = 5;

/** The menu as it stands now, including changes made with the test buttons. */
export function currentMenu(): Menu {
  const { priceRise, soldOut } = readState();
  return {
    ...sampleMenu,
    items: sampleMenu.items.map((item) => ({
      ...item,
      price: item.price + priceRise,
      available: item.available && !soldOut.includes(item.id),
    })),
  };
}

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
  const tax = Math.round((subtotal * TAX_PERCENT) / 100);
  return {
    lines,
    subtotal,
    discounts: [],
    charges: [],
    taxes: [{ name: 'Sample tax', amount: tax, includedInPrices: false }],
    total: subtotal + tax,
  };
}

export function createOrder(
  sessionId: string,
  acceptingOrders: boolean,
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
  const order = {
    ...priced,
    sessionId,
    id: `order-${number}`,
    orderNumber: number,
    tableLabel: 'T04',
    status: 'PLACED' as const,
    statusReason: null,
    estimatedReadyAt: null,
    specialInstructions: instructions,
    billId: openBillId(state, sessionId),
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

/** Allowed only before the kitchen accepts, and only if the phone's copy is up to date. */
export function cancelOrder(sessionId: string, orderId: string, expectedVersion: unknown) {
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
    statusReason: 'Cancelled by you.',
    version: order.version + 1,
  };
  changeState((state) => {
    state.orders = state.orders.map((other) => (other.id === orderId ? cancelled : other));
  });
  flagRefund(sessionId, order.billId, order.id, order.total);
  changeBill(sessionId, order.billId, () => {});
  return cancelled;
}
