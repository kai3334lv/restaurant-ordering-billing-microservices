// Everything ordered during this visit, and the bills for it.

import {
  ButtonLink,
  Card,
  EmptyState,
  ScreenLayout,
  Spinner,
  StatusBadge,
} from '../../design-system';
import { formatMoney } from '../../shared/money';
import { billStatuses, wasPaid } from './billStatus';
import { useCustomer } from './context';
import { statuses } from './orderStatus';
import { Problem } from './Problem';
import { useBills, useOrders } from './queries';
import styles from './Order.module.css';

export function VisitPage() {
  const { session, base } = useCustomer();
  const { currency } = session.restaurant;
  const orders = useOrders();
  const bills = useBills();
  const error = orders.error ?? bills.error;

  return (
    <ScreenLayout title="Your orders and bills" width="narrow">
      {(orders.isPending || bills.isPending) && !error && <Spinner label="Loading your orders" />}
      {error && (!orders.data || !bills.data) && (
        <Problem
          error={error}
          onRetry={() => {
            void orders.refetch();
            void bills.refetch();
          }}
        />
      )}
      {orders.data?.length === 0 && <EmptyState title="You have not ordered anything yet" />}

      {bills.data && bills.data.length > 0 && (
        <section className={styles.stack} aria-label="Bills">
          <h2 className={styles.sectionTitle}>Bills</h2>
          {bills.data.map((bill) => (
            <Card key={bill.id} className={styles.current}>
              <p>
                <strong>{formatMoney(bill.total, currency)}</strong>
              </p>
              <StatusBadge {...billStatuses[bill.status]} />
              <ButtonLink to={`${base}/bills/${encodeURIComponent(bill.id)}`} variant="secondary">
                {wasPaid(bill.status) ? 'View receipt' : 'View bill'}
              </ButtonLink>
            </Card>
          ))}
        </section>
      )}

      {orders.data && orders.data.length > 0 && (
        <section className={styles.stack} aria-label="Orders">
          <h2 className={styles.sectionTitle}>Orders</h2>
          {orders.data.map((order) => (
            <Card key={order.id} className={styles.current}>
              <p>
                <strong>Order {order.orderNumber}</strong> · {formatMoney(order.total, currency)}
              </p>
              <StatusBadge {...statuses[order.status]} />
              <ButtonLink
                to={`${base}/orders/${encodeURIComponent(order.id)}`}
                variant="secondary"
                aria-label={`View order ${order.orderNumber}`}
              >
                View
              </ButtonLink>
            </Card>
          ))}
        </section>
      )}

      <ButtonLink to={base} variant="secondary">
        Back to the menu
      </ButtonLink>
    </ScreenLayout>
  );
}
