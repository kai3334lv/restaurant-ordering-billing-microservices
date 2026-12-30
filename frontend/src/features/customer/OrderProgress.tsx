// The list of stages, with the ones passed ticked and the present one marked.

import type { OrderStatus } from '../../lib/api/schemas';
import { steps } from './orderStatus';
import styles from './Order.module.css';

export function OrderProgress({ status }: { status: OrderStatus }) {
  const current = steps.findIndex(([step]) => step === status);
  // A rejected or cancelled order is not on this journey.
  if (current < 0) return null;

  return (
    <ol className={styles.progress} aria-label="Order progress">
      {steps.map(([step, label], index) => (
        <li
          key={step}
          className={index <= current ? styles.reached : styles.muted}
          aria-current={index === current ? 'step' : undefined}
        >
          <span aria-hidden="true">{index < current ? '✓' : index === current ? '●' : '○'}</span>
          {label}
          {index < current && <span className="visually-hidden"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}
