// The words for payment: separate from the order's progress in the kitchen.

import type { StatusTone } from '../../design-system';
import type { Bill, PaymentMethod } from '../../lib/api/schemas';

export const billStatuses: Record<Bill['status'], { label: string; tone: StatusTone }> = {
  UNPAID: { label: 'Not paid', tone: 'neutral' },
  PENDING: { label: 'Waiting for payment to be confirmed', tone: 'active' },
  PAID: { label: 'Paid', tone: 'done' },
  PARTIALLY_REFUNDED: { label: 'Partly refunded', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'danger' },
};

export const methodLabels: Record<PaymentMethod, string> = {
  UPI: 'UPI app',
  CARD: 'Card',
  CASH: 'Cash at the counter',
};

/** Money has been received, even if some of it was later returned. */
export const wasPaid = (status: Bill['status']) => status !== 'UNPAID' && status !== 'PENDING';
