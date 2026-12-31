// One order: what to cook, and the buttons that move it along.

import { useState } from 'react';
import { Button, StatusBadge, type StatusTone } from '../../design-system';
import { changeStatus, markHurrySeen, setReadyIn } from '../../lib/api/kitchen';
import type { KitchenOrder, OrderStatus } from '../../lib/api/schemas';
import styles from './Kitchen.module.css';
import { useKitchenAction } from './useKitchen';

const statuses: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  PLACED: { label: 'New', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted', tone: 'active' },
  PREPARING: { label: 'Cooking', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
  SERVED: { label: 'Served', tone: 'done' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

const MINUTE_CHOICES = [10, 15, 20, 30, 45];
const EXTRA_MINUTES = 5;

/** The one button that takes an order to its next step. */
const nextStep: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  ACCEPTED: { to: 'PREPARING', label: 'Start cooking' },
  PREPARING: { to: 'READY', label: 'Ready' },
  READY: { to: 'SERVED', label: 'Served' },
};

interface OrderCardProps {
  order: KitchenOrder;
  now: number;
  /** Opens the box that asks why an order is being turned down. */
  onRefuse: (order: KitchenOrder) => void;
}

export function OrderCard({ order, now, onRefuse }: OrderCardProps) {
  const action = useKitchenAction();
  const [minutes, setMinutes] = useState(15);
  const { id, orderNumber: number, status, version } = order;

  const step = nextStep[status];
  const cooking = status === 'ACCEPTED' || status === 'PREPARING';
  const waited = Math.max(0, Math.floor((now - Date.parse(order.createdAt)) / 60_000));
  const left =
    cooking && order.estimatedReadyAt
      ? Math.round((Date.parse(order.estimatedReadyAt) - now) / 60_000)
      : null;
  const move = (to: OrderStatus, extra: { minutes?: number } = {}) =>
    action.mutate(() => changeStatus(id, { to, expectedVersion: version, ...extra }));

  const look = [styles.card, status === 'PLACED' && styles.fresh, order.hurriedAt && styles.hurried]
    .filter(Boolean)
    .join(' ');

  return (
    <li className={look} aria-label={`Order ${number}, table ${order.tableLabel}`}>
      {order.hurriedAt && (
        <div className={styles.alert}>
          <strong>⚠ Hurry Up</strong>
          <Button
            variant="secondary"
            aria-label={`Got it, order ${number}`}
            loading={action.isPending}
            onClick={() => action.mutate(() => markHurrySeen(id))}
          >
            Got it
          </Button>
        </div>
      )}

      <div className={styles.head}>
        <h3 className={styles.table}>Table {order.tableLabel}</h3>
        <span className={styles.muted}>
          #{number} · {waited === 0 ? 'just now' : `${waited} min ago`}
        </span>
      </div>

      <ul className={styles.lines}>
        {order.lines.map((line, index) => (
          <li key={index}>
            <strong>{line.quantity} ×</strong> {line.name}
            {line.options.length > 0 && (
              <span className={styles.muted}> ({line.options.join(', ')})</span>
            )}
            {line.note && <p className={styles.note}>Note: {line.note}</p>}
          </li>
        ))}
      </ul>
      {order.specialInstructions && (
        <p className={styles.note}>Instructions: {order.specialInstructions}</p>
      )}

      {status !== 'PLACED' && (
        <div className={styles.row}>
          <StatusBadge {...statuses[status]} />
          {left !== null && (
            <span className={left < 0 ? styles.late : styles.muted}>
              {left < 0 ? `⚠ Late by ${-left} min` : `Ready in ${left} min`}
            </span>
          )}
        </div>
      )}

      <div className={styles.row}>
        {status === 'PLACED' && (
          <>
            <label className={styles.minutes}>
              Ready in
              <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
                {MINUTE_CHOICES.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice} min
                  </option>
                ))}
              </select>
            </label>
            <Button
              key="accept"
              size="lg"
              className={styles.main}
              data-tap-guard
              aria-label={`Accept order ${number}`}
              loading={action.isPending}
              onClick={() => move('ACCEPTED', { minutes })}
            >
              Accept
            </Button>
            <Button
              variant="secondary"
              size="lg"
              aria-label={`Reject order ${number}`}
              onClick={() => onRefuse(order)}
            >
              Reject
            </Button>
          </>
        )}
        {step && (
          // A new button for each step, so that a double tap cannot take two steps.
          <Button
            key={step.to}
            size="lg"
            className={styles.main}
            data-tap-guard
            aria-label={`${step.label}, order ${number}`}
            loading={action.isPending}
            onClick={() => move(step.to)}
          >
            {step.label}
          </Button>
        )}
        {cooking && (
          <>
            <Button
              variant="secondary"
              aria-label={`+${EXTRA_MINUTES} min for order ${number}`}
              loading={action.isPending}
              onClick={() =>
                action.mutate(() => setReadyIn(id, Math.max(left ?? 0, 0) + EXTRA_MINUTES, version))
              }
            >
              +{EXTRA_MINUTES} min
            </Button>
            <button
              type="button"
              className={styles.quiet}
              aria-label={`Cancel order ${number}`}
              onClick={() => onRefuse(order)}
            >
              Cancel
            </button>
          </>
        )}
        {order.undoTo && (
          <button
            type="button"
            className={styles.quiet}
            aria-label={`Undo, order ${number}`}
            disabled={action.isPending}
            onClick={() => move(order.undoTo!)}
          >
            Undo
          </button>
        )}
      </div>
    </li>
  );
}
