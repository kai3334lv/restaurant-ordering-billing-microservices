// Nine orders at a time: table, how far along, and what was ordered.

import { EmptyState, StatusBadge, type StatusTone } from '../../design-system';
import type { TvOrder } from '../../lib/api/schemas';
import { useNow } from '../../shared/useNow';
import styles from './Tv.module.css';
import { useSlides } from './useSlides';

const statuses: Record<TvOrder['status'], { label: string; tone: StatusTone }> = {
  PLACED: { label: 'Received', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted', tone: 'active' },
  PREPARING: { label: 'Preparing', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
};

/** Longer orders end in "+2 more", so that every card stays the same size. */
const DISHES_SHOWN = 3;

/** "About 10 min", and never a countdown below zero. */
function waitFor(order: TvOrder, now: number): string | null {
  const cooking = order.status === 'ACCEPTED' || order.status === 'PREPARING';
  if (!cooking || !order.estimatedReadyAt) return null;
  const left = Date.parse(order.estimatedReadyAt) - now;
  return left > 0 ? `About ${Math.max(1, Math.round(left / 60_000))} min` : 'Delayed';
}

export function TvBoard({ orders }: { orders: TvOrder[] }) {
  const now = useNow();
  const { cards, page, pages } = useSlides(orders);

  if (cards.length === 0) return <EmptyState title="No orders right now" />;

  return (
    <>
      <ul className={styles.board}>
        {cards.map((order) => {
          const wait = waitFor(order, now);
          const more = order.lines.length - DISHES_SHOWN;
          return (
            <li
              key={order.id}
              className={order.status === 'READY' ? `${styles.card} ${styles.ready}` : styles.card}
              aria-label={`Table ${order.tableLabel}, order ${order.orderNumber}`}
            >
              <div className={styles.head}>
                <h2 className={styles.table}>Table {order.tableLabel}</h2>
                <span className={styles.muted}>#{order.orderNumber}</span>
              </div>
              <div className={styles.progress}>
                <StatusBadge {...statuses[order.status]} />
                {wait && <span className={styles.muted}>{wait}</span>}
              </div>
              <ul className={styles.dishes}>
                {order.lines.slice(0, DISHES_SHOWN).map((line, index) => (
                  <li key={index}>
                    {line.quantity} × {line.name}
                  </li>
                ))}
                {more > 0 && <li className={styles.muted}>+{more} more</li>}
              </ul>
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <p className={styles.pages}>
          Page {page + 1} of {pages}
        </p>
      )}
    </>
  );
}
