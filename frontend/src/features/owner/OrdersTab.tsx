// Live orders. Every order arrives here first. Accepting it sends it to the kitchen with the usual
// cooking time; after that the kitchen moves it along, and the owner or manager can hurry it.

import { useState } from 'react';
import { Button, EmptyState, StatusBadge, type StatusTone } from '../../design-system';
import {
  cancelOwnerOrder,
  acceptOwnerOrder,
  getOwnerOrders,
  hurryOrder,
} from '../../lib/api/owner';
import type { OrderStatus, OwnerOrder } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import {
  Confirm,
  LongList,
  Loaded,
  Quiet,
  useOwnerAction,
  useOwnerData,
  type Question,
} from './common';
import styles from './Owner.module.css';

export const statuses: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  PLACED: { label: 'New', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted', tone: 'active' },
  PREPARING: { label: 'Preparing', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
  SERVED: { label: 'Served', tone: 'done' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

export const open: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY'];

export const clock = (time: string) =>
  new Date(time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Not accepted yet, so the kitchen does not have it. */
export const isWaiting = (order: OwnerOrder) => order.status === 'PLACED';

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
        {isWaiting(order) && (
          <Button
            aria-label={`Accept order ${order.orderNumber}`}
            loading={action.isPending}
            onClick={() => action.mutate(() => acceptOwnerOrder(order.id, order.version))}
          >
            Accept
          </Button>
        )}
        {(order.status === 'ACCEPTED' || order.status === 'PREPARING') && (
          <Quiet
            label={`Hurry Up order ${order.orderNumber}`}
            onClick={() => action.mutate(() => hurryOrder(order.id))}
          >
            Hurry Up
          </Quiet>
        )}
        {(isWaiting(order) || order.status === 'ACCEPTED') && (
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
        // Those still to accept come first, the longest wait at the top.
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
                <LongList items={finished} row={row} />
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
