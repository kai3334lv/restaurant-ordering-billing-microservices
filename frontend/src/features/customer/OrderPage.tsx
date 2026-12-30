// The confirmation: the order number and what was ordered, loaded from the backend.

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import {
  ButtonLink,
  EmptyState,
  ScreenLayout,
  Spinner,
  StatusBadge,
  type StatusTone,
} from '../../design-system';
import { errorCode } from '../../lib/api';
import { getOrder } from '../../lib/api/customer';
import type { OrderStatus } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { useCustomer } from './context';
import { Problem } from './Problem';
import { Totals } from './Totals';
import styles from './Order.module.css';

const statuses: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  PLACED: { label: 'Waiting for the kitchen to accept', tone: 'neutral' },
  ACCEPTED: { label: 'Accepted by the kitchen', tone: 'active' },
  PREPARING: { label: 'Being prepared', tone: 'active' },
  READY: { label: 'Ready', tone: 'done' },
  SERVED: { label: 'Served', tone: 'done' },
  REJECTED: { label: 'Not accepted by the kitchen', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
};

export function OrderPage() {
  const { orderId = '' } = useParams();
  const { session, base } = useCustomer();
  const { sessionId } = session;
  const { currency } = session.restaurant;
  const query = useQuery({
    queryKey: ['customer', 'order', sessionId, orderId],
    queryFn: ({ signal }) => getOrder(sessionId, orderId, signal),
  });
  const order = query.data;

  return (
    <ScreenLayout title={order ? `Order ${order.orderNumber}` : 'Your order'} width="narrow">
      {query.isPending && <Spinner label="Loading your order" />}
      {query.isError &&
        !order &&
        (errorCode(query.error) === 'NOT_FOUND' ? (
          <EmptyState title="We cannot find that order" />
        ) : (
          <Problem error={query.error} onRetry={() => void query.refetch()} />
        ))}
      {order && (
        <>
          <p>
            Your order for <strong>table {order.tableLabel}</strong> has been placed.
          </p>
          <StatusBadge {...statuses[order.status]} />
          {order.statusReason && <p>{order.statusReason}</p>}
          <ul className={styles.summary}>
            {order.lines.map((line, index) => (
              <li key={index} className={styles.totalRow}>
                <span>
                  {line.quantity} × {line.name}
                  <span className={styles.muted}>
                    {line.options.length > 0 &&
                      ` (${line.options.map((option) => option.name).join(', ')})`}
                    {line.note && ` · Note: ${line.note}`}
                  </span>
                </span>
                <span>{formatMoney(line.lineTotal, currency)}</span>
              </li>
            ))}
          </ul>
          {order.specialInstructions && <p>Instructions: {order.specialInstructions}</p>}
          <Totals totals={order} currency={currency} />
        </>
      )}
      <ButtonLink to={base} variant="secondary">
        Back to the menu
      </ButtonLink>
    </ScreenLayout>
  );
}
