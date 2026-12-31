// Live orders. The owner or manager confirms the first order of a visit, and can hurry or cancel
// orders, but only the kitchen moves them along.

import { useState } from 'react';
import { Button, EmptyState, StatusBadge, type StatusTone } from '../../design-system';
import {
  cancelOwnerOrder,
  confirmOwnerOrder,
  getOwnerOrders,
  hurryOrder,
} from '../../lib/api/owner';
import type { OrderStatus, OwnerOrder } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { Confirm, Loaded, Quiet, useOwnerAction, useOwnerData, type Question } from './common';
import styles from './Owner.module.css';

const statuses: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  PLACED: { label: 'New', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted', tone: 'active' },
  PREPARING: { label: 'Preparing', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
  SERVED: { label: 'Served', tone: 'done' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

const open: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'];

const clock = (time: string) =>
  new Date(time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Nobody has checked yet that someone is really at the table, so the kitchen does not have it. */
export const isWaiting = (order: OwnerOrder) =>
  order.status === 'PLACED' && order.needsConfirmation;

export function OrdersTab({ currency }: { currency: string }) {
  const query = useOwnerData('orders', getOwnerOrders);
  const action = useOwnerAction();
  const [question, setQuestion] = useState<Question | null>(null);

  const row = (order: OwnerOrder) => (
    <li key={order.id} className={styles.item}>
      <div className={styles.main}>
        <p className={styles.name}>
          Table {order.tableLabel} · #{order.orderNumber}
        </p>
        {order.lines.map((line, index) => (
          <p key={index}>
            {line.quantity} × {line.name}
            {line.options.length > 0 && (
              <span className={styles.muted}>
                {' '}
                ({line.options.map((option) => option.name).join(', ')})
              </span>
            )}
          </p>
        ))}
        <p className={styles.muted}>
          {clock(order.createdAt)} · {formatMoney(order.total, currency)}
          {order.hurriedAt && ` · Hurry Up sent ${clock(order.hurriedAt)}`}
          {order.hurrySeen && ' · seen by the kitchen'}
        </p>
        {isWaiting(order) && (
          <p>
            <strong>First order of this visit.</strong> Check that someone is at table{' '}
            {order.tableLabel}.
          </p>
        )}
      </div>
      <div className={styles.actions}>
        <StatusBadge
          {...(isWaiting(order)
            ? { label: 'To confirm', tone: 'neutral' as const }
            : statuses[order.status])}
        />
        {isWaiting(order) && (
          <Button
            aria-label={`Confirm order ${order.orderNumber}`}
            loading={action.isPending}
            onClick={() => action.mutate(() => confirmOwnerOrder(order.id, order.version))}
          >
            Confirm
          </Button>
        )}
        {!isWaiting(order) && open.includes(order.status) && order.status !== 'READY' && (
          <Quiet
            label={`Hurry Up order ${order.orderNumber}`}
            onClick={() => action.mutate(() => hurryOrder(order.id))}
          >
            Hurry Up
          </Quiet>
        )}
        {order.status === 'PLACED' && (
          <Quiet
            danger
            label={`Cancel order ${order.orderNumber}`}
            onClick={() =>
              setQuestion({
                title: `Cancel order ${order.orderNumber}?`,
                message: `Table ${order.tableLabel} will be told the restaurant cancelled it.`,
                answer: 'Cancel order',
                run: () => cancelOwnerOrder(order.id, order.version),
              })
            }
          >
            Cancel
          </Quiet>
        )}
      </div>
    </li>
  );

  return (
    <Loaded query={query}>
      {({ orders }) => {
        // Those waiting for staff come first, the longest wait at the top.
        const current = [
          ...orders.filter(isWaiting).reverse(),
          ...orders.filter((order) => open.includes(order.status) && !isWaiting(order)),
        ];
        const finished = orders.filter((order) => !open.includes(order.status));
        return (
          <>
            {current.length === 0 ? (
              <EmptyState title="No open orders" />
            ) : (
              <ul className={styles.list}>{current.map(row)}</ul>
            )}
            {finished.length > 0 && (
              <details>
                <summary>Finished ({finished.length})</summary>
                <ul className={styles.list}>{finished.map(row)}</ul>
              </details>
            )}
            <p className={styles.muted}>Only the kitchen changes how far an order has got.</p>
            <Confirm question={question} onClose={() => setQuestion(null)} />
          </>
        );
      }}
    </Loaded>
  );
}
