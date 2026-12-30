// Orders still on the way, shown on the menu.

import { ButtonLink, Card, StatusBadge } from '../../design-system';
import { useCustomer } from './context';
import { statuses } from './orderStatus';
import { useOrders } from './queries';
import styles from './Order.module.css';

export function CurrentOrders() {
  const { base } = useCustomer();
  // If this cannot be loaded, the menu still works, so nothing is shown.
  const orders = useOrders().data;
  if (!orders?.length) return null;
  const current = orders.filter(
    (order) => order.status !== 'SERVED' && order.status !== 'CANCELLED',
  );

  return (
    <section className={styles.stack} aria-label="Your orders">
      {current.map((order) => (
        <Card key={order.id} className={styles.current}>
          <p>
            <strong>Order {order.orderNumber}</strong>
          </p>
          <StatusBadge {...statuses[order.status]} />
          <ButtonLink
            to={`${base}/orders/${encodeURIComponent(order.id)}`}
            variant="secondary"
            aria-label={`Track order ${order.orderNumber}`}
          >
            Track
          </ButtonLink>
        </Card>
      ))}
      <ButtonLink to={`${base}/orders`}>Your orders and bill</ButtonLink>
    </section>
  );
}
