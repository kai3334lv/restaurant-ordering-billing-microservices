// The words for each stage of an order. Only the kitchen moves an order from one to the next.

import type { StatusTone } from '../../design-system';
import type { Order, OrderStatus } from '../../lib/api/schemas';

export const statuses: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  PLACED: { label: 'Waiting for the kitchen to accept', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted by the kitchen', tone: 'active' },
  PREPARING: { label: 'Being prepared', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
  SERVED: { label: 'Served', tone: 'done' },
  REJECTED: { label: 'Not accepted by the kitchen', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

/** The first order of a visit waits until a member of staff has seen who is at the table. */
export const isWaitingForStaff = (order: Order) =>
  order.status === 'PLACED' && order.needsConfirmation;

export const statusOf = (order: Order): { label: string; tone: StatusTone } =>
  isWaitingForStaff(order)
    ? { label: 'Waiting for our staff to confirm', tone: 'neutral' }
    : statuses[order.status];

/** The normal journey of an order, for the progress list. */
export const steps: [OrderStatus, string][] = [
  ['PLACED', 'Order placed'],
  ['ACCEPTED', 'Accepted'],
  ['PREPARING', 'Preparing'],
  ['READY', 'Ready'],
  ['SERVED', 'Served'],
];

/** Nothing more will happen to the order. */
export const isFinished = (status: OrderStatus) =>
  status === 'SERVED' || status === 'REJECTED' || status === 'CANCELLED';
