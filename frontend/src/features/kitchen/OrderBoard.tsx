// The three columns, and the orders that are over.

import { useState } from 'react';
import type { KitchenOrder, OrderStatus } from '../../lib/api/schemas';
import { useNow } from '../../shared/useNow';
import styles from './Kitchen.module.css';
import { OrderCard } from './OrderCard';
import { CancelDialog } from './CancelDialog';

const columns: { title: string; holds: OrderStatus[] }[] = [
  { title: 'New', holds: ['ACCEPTED'] },
  { title: 'Cooking', holds: ['PREPARING'] },
  { title: 'Ready', holds: ['READY'] },
];
const over: OrderStatus[] = ['SERVED', 'CANCELLED'];
/** How many finished orders are kept on screen. */
const DONE_SHOWN = 20;

export function OrderBoard({ orders }: { orders: KitchenOrder[] }) {
  const now = useNow();
  const [cancelling, setCancelling] = useState<KitchenOrder | null>(null);
  const done = orders.filter((order) => over.includes(order.status));

  const card = (order: KitchenOrder) => (
    <OrderCard key={order.id} order={order} now={now} onCancel={setCancelling} />
  );

  return (
    <>
      <div className={styles.board}>
        {columns.map(({ title, holds }) => {
          const here = orders.filter((order) => holds.includes(order.status));
          return (
            <section key={title} aria-label={title}>
              <h2 className={styles.column}>
                {title} ({here.length})
              </h2>
              {here.length === 0 ? (
                <p className={styles.muted}>Nothing here.</p>
              ) : (
                <ul className={styles.cards}>{here.map(card)}</ul>
              )}
            </section>
          );
        })}
      </div>
      {done.length > 0 && (
        <details>
          <summary className={styles.summary}>Done ({done.length})</summary>
          <ul className={`${styles.cards} ${styles.done}`}>
            {done.slice(-DONE_SHOWN).reverse().map(card)}
          </ul>
        </details>
      )}
      <CancelDialog order={cancelling} onClose={() => setCancelling(null)} />
    </>
  );
}
