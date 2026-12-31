// The three columns, and the orders that are over.

import { useEffect, useState } from 'react';
import type { KitchenOrder, OrderStatus } from '../../lib/api/schemas';
import styles from './Kitchen.module.css';
import { OrderCard } from './OrderCard';
import { RefuseDialog } from './RefuseDialog';

const columns: { title: string; holds: OrderStatus[] }[] = [
  { title: 'New', holds: ['PLACED'] },
  { title: 'Cooking', holds: ['ACCEPTED', 'PREPARING'] },
  { title: 'Ready', holds: ['READY'] },
];
const over: OrderStatus[] = ['SERVED', 'REJECTED', 'CANCELLED'];
/** How many finished orders are kept on screen. */
const DONE_SHOWN = 20;

/** The time, moved on often enough for "3 min ago". */
function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function OrderBoard({ orders }: { orders: KitchenOrder[] }) {
  const now = useNow();
  const [refusing, setRefusing] = useState<KitchenOrder | null>(null);
  const done = orders.filter((order) => over.includes(order.status));

  const card = (order: KitchenOrder) => (
    <OrderCard key={order.id} order={order} now={now} onRefuse={setRefusing} />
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
      <RefuseDialog order={refusing} onClose={() => setRefusing(null)} />
    </>
  );
}
