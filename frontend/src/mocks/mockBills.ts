// Pretend bills and payments. A test button confirms them.
import { paymentMethodSchema, type Bill, type Payment } from '../lib/api/schemas';
import { randomId } from '../shared/randomId';
import { announce } from './mockEvents';
import { Refusal } from './mockRefusal';
import { changeState, readState, type BillRecord, type MockState } from './mockStore';

const UPI_MINUTES = 10;

const emptyRecord = (): BillRecord => ({
  payments: [],
  refunds: [],
  paidOrderIds: null,
  version: 1,
});

/** A waiting payment that has run out of time shows as expired. */
function withExpiry(payment: Payment): Payment {
  const late =
    payment.status === 'PENDING' && payment.expiresAt && Date.parse(payment.expiresAt) < Date.now();
  return late ? { ...payment, status: 'EXPIRED', nextStep: null } : payment;
}

/** A bill is worked out from its orders; only its payments and refunds are stored. */
function buildBill(state: MockState, sessionId: string, billId: string): Bill | undefined {
  const record = state.bills[billId] ?? emptyRecord();
  const orders = state.orders.filter(
    (order) =>
      order.sessionId === sessionId &&
      order.billId === billId &&
      // A paid bill keeps what was paid for; an unpaid one drops cancelled orders.
      (record.paidOrderIds?.includes(order.id) ?? order.status !== 'CANCELLED'),
  );
  const first = orders[0];
  if (!first) return undefined;

  const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
  const payments = record.payments.map(withExpiry);
  const paid = record.paidOrderIds !== null;
  const refunded = sum(record.refunds.map((refund) => refund.amount));
  const total = sum(orders.map((order) => order.total));
  const discounts = orders.flatMap((order) => order.discounts);

  let status: Bill['status'] = 'UNPAID';
  if (payments.some((payment) => payment.status === 'PENDING')) status = 'PENDING';
  if (paid) status = 'PAID';
  if (record.refunds.some((refund) => refund.status === 'SUCCEEDED')) {
    status = refunded < total ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
  }

  return {
    id: billId,
    receiptNumber: paid ? `R-${first.orderNumber}` : null,
    status,
    orderIds: orders.map((order) => order.id),
    lines: orders.flatMap((order) => order.lines),
    subtotal: sum(orders.map((order) => order.subtotal)),
    discounts: discounts[0]
      ? [{ name: discounts[0].name, amount: sum(discounts.map((one) => one.amount)) }]
      : [],
    charges: [],
    taxes: [
      {
        name: 'Sample tax',
        amount: sum(orders.flatMap((order) => order.taxes.map((tax) => tax.amount))),
        includedInPrices: false,
      },
    ],
    total,
    payments,
    // Without the reason, which is the restaurant's own note.
    refunds: record.refunds.map(({ amount, status, reference, createdAt }) => ({
      amount,
      status,
      reference,
      createdAt,
    })),
    version: record.version,
    createdAt: first.createdAt,
  };
}

export function listBills(sessionId: string) {
  const state = readState();
  const ids = new Set(
    state.orders.filter((order) => order.sessionId === sessionId).map((order) => order.billId),
  );
  return { bills: [...ids].flatMap((id) => buildBill(state, sessionId, id) ?? []) };
}

export function findBill(sessionId: string, billId: string): Bill {
  const bill = buildBill(readState(), sessionId, billId);
  if (!bill) throw new Refusal(404, 'NOT_FOUND');
  return bill;
}

/** New orders join the open bill. Starting a payment closes a bill to new orders. */
export function openBillId(state: MockState, sessionId: string): string {
  let number = 1;
  while (state.bills[`bill-${sessionId}-${number}`]?.payments.length) number += 1;
  return `bill-${sessionId}-${number}`;
}

/** Changes one bill's stored record and tells the customer's phone. */
export function changeBill(
  sessionId: string,
  billId: string,
  change: (record: BillRecord) => void,
): void {
  let version = 0;
  changeState((state) => {
    const record = state.bills[billId] ?? emptyRecord();
    change(record);
    version = record.version += 1;
    state.bills[billId] = record;
  });
  announce({ type: 'bill.updated', billId, version }, sessionId);
}

export function startPayment(
  sessionId: string,
  billId: string,
  key: string | null,
  rawBody: string,
): Payment {
  if (!key) throw new Refusal(400, 'VALIDATION_FAILED');
  const bill = findBill(sessionId, billId);

  const used = readState().keys[`${sessionId}:${key}`];
  if (used) {
    if (used.body !== rawBody) throw new Refusal(422, 'IDEMPOTENCY_KEY_REUSED');
    const first = bill.payments.find((payment) => payment.id === used.resultId);
    if (first) return first;
  }

  const body = JSON.parse(rawBody) as { method?: unknown; expectedAmount?: unknown };
  const method = paymentMethodSchema.safeParse(body.method);
  if (!method.success) throw new Refusal(400, 'VALIDATION_FAILED');
  if (bill.status === 'PAID' || bill.status.endsWith('REFUNDED')) {
    throw new Refusal(409, 'BILL_ALREADY_PAID');
  }
  const pending = bill.payments.find((payment) => payment.status === 'PENDING');
  if (pending) throw new Refusal(409, 'PAYMENT_ALREADY_PENDING', { payment: pending });
  if (body.expectedAmount !== bill.total) throw new Refusal(409, 'AMOUNT_CHANGED', { bill });

  const payment = newPayment(bill, method.data);
  changeState(
    (state) => void (state.keys[`${sessionId}:${key}`] = { body: rawBody, resultId: payment.id }),
  );
  changeBill(sessionId, billId, (record) => void record.payments.push(payment));
  return payment;
}

/** A payment that is now waiting to be confirmed. */
function newPayment(bill: Bill, method: Payment['method']): Payment {
  const nextStep: Payment['nextStep'] =
    method === 'UPI'
      ? // Deliberately names nobody to pay, so no real money can be sent from a test.
        { type: 'OPEN_UPI_APP', uri: 'upi://sample-not-a-payment' }
      : method === 'CARD'
        ? { type: 'REDIRECT', url: 'https://example.com/sample-card-page' }
        : { type: 'PAY_AT_COUNTER' };
  return {
    id: `pay-${bill.id}-${bill.payments.length + 1}`,
    method,
    amount: bill.total,
    status: 'PENDING',
    nextStep,
    transactionReference: null,
    expiresAt: method === 'CASH' ? null : new Date(Date.now() + UPI_MINUTES * 60_000).toISOString(),
    paidAt: null,
  };
}

/**
 * The counter shows a UPI QR code. There is only ever one payment waiting on a bill: a UPI one
 * that is already there is shown again, and a cash one that has not happened makes way.
 */
export function startCounterUpi(sessionId: string, billId: string): void {
  const bill = findBill(sessionId, billId);
  if (bill.status !== 'UNPAID' && bill.status !== 'PENDING') {
    throw new Refusal(409, 'BILL_ALREADY_PAID');
  }
  const pending = bill.payments.find((payment) => payment.status === 'PENDING');
  if (pending?.method === 'UPI') return;
  // Money may already be moving on a card, so that one has to finish first.
  if (pending?.method === 'CARD') throw new Refusal(409, 'CARD_PAYMENT_PENDING');
  if (pending) finishPayment(sessionId, billId, 'CANCELLED');

  const payment = newPayment(findBill(sessionId, billId), 'UPI');
  changeBill(sessionId, billId, (record) => void record.payments.push(payment));
}

/** Ends the waiting payment on a bill, one way or another. */
export function finishPayment(
  sessionId: string,
  billId: string,
  status: 'SUCCEEDED' | 'FAILED' | 'CANCELLED',
): Payment | undefined {
  const bill = buildBill(readState(), sessionId, billId);
  const pending = bill?.payments.find((payment) => payment.status === 'PENDING');
  if (!bill || !pending) return undefined;

  const finished: Payment = {
    ...pending,
    status,
    nextStep: null,
    expiresAt: null,
    ...(status === 'SUCCEEDED' && {
      paidAt: new Date().toISOString(),
      transactionReference: `SAMPLE-${pending.id.toUpperCase()}`,
    }),
  };
  changeBill(sessionId, billId, (record) => {
    record.payments = record.payments.map((other) => (other.id === pending.id ? finished : other));
    if (status === 'SUCCEEDED') record.paidOrderIds = bill.orderIds;
  });
  return finished;
}

/** Staff say the money has arrived. A waiting payment is confirmed, or a cash one recorded. */
export function collectBill(sessionId: string, billId: string): void {
  const bill = findBill(sessionId, billId);
  if (bill.status !== 'UNPAID' && bill.status !== 'PENDING') {
    throw new Refusal(409, 'BILL_ALREADY_PAID');
  }
  if (bill.status === 'UNPAID') {
    changeBill(sessionId, billId, (record) => {
      record.payments.push({
        id: `pay-${billId}-${record.payments.length + 1}`,
        method: 'CASH',
        amount: bill.total,
        status: 'PENDING',
        nextStep: null,
        transactionReference: null,
        expiresAt: null,
        paidAt: null,
      });
    });
  }
  finishPayment(sessionId, billId, 'SUCCEEDED');
}

/** What has been asked back and not yet paid, and how much of a bill could still be given back. */
function refundable(bill: Bill) {
  const sum = (entries: Bill['refunds']) => entries.reduce((all, one) => all + one.amount, 0);
  return {
    asked: sum(bill.refunds.filter((one) => one.status === 'REQUESTED')),
    left: bill.total - sum(bill.refunds.filter((one) => one.status !== 'FAILED')),
  };
}

/**
 * Gives money back: what was asked for after a cancellation, exactly, or otherwise any part of what
 * is left of the bill.
 */
export function refund(
  sessionId: string,
  billId: string,
  body: Record<string, unknown>,
  key: string | null,
): void {
  if (!key) throw new Refusal(400, 'VALIDATION_FAILED');
  const raw = JSON.stringify(body);
  const stored = `refund:${billId}:${key}`;
  const used = readState().keys[stored];
  if (used) {
    if (used.body !== raw) throw new Refusal(422, 'IDEMPOTENCY_KEY_REUSED');
    return;
  }

  const bill = findBill(sessionId, billId);
  const { asked, left } = refundable(bill);
  const paid = readState().bills[billId]?.paidOrderIds;
  if (!paid || (!asked && left <= 0)) throw new Refusal(409, 'NOTHING_TO_REFUND');
  if (body.expectedVersion !== bill.version) throw new Refusal(409, 'VERSION_CONFLICT');
  const amount = Number(body.amount);
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (!Number.isInteger(amount) || amount <= 0 || !reason || reason.length > 100) {
    throw new Refusal(400, 'VALIDATION_FAILED');
  }
  if (asked ? amount !== asked : amount > left) throw new Refusal(409, 'AMOUNT_CHANGED');

  changeState((state) => void (state.keys[stored] = { body: raw, resultId: billId }));
  changeBill(sessionId, billId, (record) => {
    const done = { status: 'SUCCEEDED' as const, reference: 'SAMPLE-REFUND', reason };
    if (asked) {
      record.refunds = record.refunds.map((entry) =>
        entry.status === 'REQUESTED' ? { ...entry, ...done } : entry,
      );
      return;
    }
    record.refunds.push({ amount, ...done, createdAt: new Date().toISOString() });
  });
}

/** Everything that can still be given back, in one go. For test controls and tests. */
export function refundAll(sessionId: string, billId: string): void {
  const bill = findBill(sessionId, billId);
  const { asked, left } = refundable(bill);
  const body = { amount: asked || left, reason: 'Test refund.', expectedVersion: bill.version };
  refund(sessionId, billId, body, randomId());
}
export function cancelPayment(sessionId: string, paymentId: string): Payment {
  const bill = listBills(sessionId).bills.find((candidate) =>
    candidate.payments.some((payment) => payment.id === paymentId),
  );
  const payment = bill?.payments.find((candidate) => candidate.id === paymentId);
  if (!bill || !payment) throw new Refusal(404, 'NOT_FOUND');
  // A finished payment is reported as it is; only a waiting one can be abandoned.
  if (payment.status !== 'PENDING') return payment;
  return finishPayment(sessionId, bill.id, 'CANCELLED')!;
}

/** When an order that was already paid for is dropped, staff are asked to return the money. */
export function flagRefund(sessionId: string, billId: string, orderId: string, amount: number) {
  if (!readState().bills[billId]?.paidOrderIds?.includes(orderId)) return;
  changeBill(sessionId, billId, (record) => {
    record.refunds.push({
      amount,
      status: 'REQUESTED',
      reference: null,
      createdAt: new Date().toISOString(),
    });
  });
}
