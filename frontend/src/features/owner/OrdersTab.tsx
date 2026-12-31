// Live orders. The owner can hurry or cancel them, but only the kitchen moves them along.

import { useState } from 'react';
import { EmptyState, StatusBadge, type StatusTone } from '../../design-system';
import { cancelOwnerOrder, getOwnerOrders, hurryOrder } from '../../lib/api/owner';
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
      </div>
      <div className={styles.actions}>
        <StatusBadge {...statuses[order.status]} />
        {open.includes(order.status) && order.status !== 'READY' && (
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
        const current = orders.filter((order) => open.includes(order.status));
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
