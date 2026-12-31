// How much of a bill has been asked back, and how much could still be given back.
import type { OwnerBill } from '../../lib/api/schemas';

const sum = (refunds: OwnerBill['refunds']) => refunds.reduce((all, one) => all + one.amount, 0);

export const askedBack = (bill: OwnerBill) =>
  sum(bill.refunds.filter((one) => one.status === 'REQUESTED'));

/** Nothing, until the bill is paid. */
export const leftToRefund = (bill: OwnerBill) =>
  bill.status === 'PAID' || bill.status === 'PARTIALLY_REFUNDED'
    ? bill.total - sum(bill.refunds.filter((one) => one.status !== 'FAILED'))
    : 0;
