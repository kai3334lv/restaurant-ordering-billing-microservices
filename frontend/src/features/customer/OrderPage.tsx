// One order: its number, how far it has got, and what was ordered. It updates by itself.

import { useParams } from 'react-router';
import { ButtonLink, EmptyState, ScreenLayout, Spinner, StatusBadge } from '../../design-system';
import { errorCode } from '../../lib/api';
import type { Order } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { CancelOrder } from './CancelOrder';
import { useCustomer } from './context';
import { OrderProgress } from './OrderProgress';
import { isFinished, isWaitingForStaff, statusOf } from './orderStatus';
import { Problem } from './Problem';
import { useOrder } from './queries';
import { clockTime } from './time';
import { Totals } from './Totals';
import styles from './Order.module.css';

const opening: Partial<Record<Order['status'], string>> = {
  REJECTED: 'was not accepted.',
  CANCELLED: 'was cancelled.',
};

export function OrderPage() {
  const { orderId = '' } = useParams();
  const { session, base, connection } = useCustomer();
  const { currency } = session.restaurant;
  const query = useOrder(orderId);
  const order = query.data;
  const cooking = order?.status === 'ACCEPTED' || order?.status === 'PREPARING';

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
            Your order for <strong>table {order.tableLabel}</strong>{' '}
            {opening[order.status] ?? 'has been placed.'}
          </p>
          {/* Read out by screen readers when it changes. */}
          <div role="status">
            <StatusBadge {...statusOf(order)} />
          </div>
          {isWaitingForStaff(order) && (
            <p>
              This is the first order of your visit. A member of staff will check it, then it goes
              to the kitchen.
            </p>
          )}
          {order.statusReason && <p>{order.statusReason}</p>}
          {cooking && order.estimatedReadyAt && (
            <p>Expected to be ready around {clockTime(order.estimatedReadyAt)}.</p>
          )}
          <OrderProgress status={order.status} />
          {connection === 'paused' && !isFinished(order.status) && (
            <p className={styles.muted}>
              Live updates are paused. This page checks every 15 seconds.
            </p>
          )}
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
          {order.status !== 'CANCELLED' && order.status !== 'REJECTED' && (
            <ButtonLink to={`${base}/bills/${encodeURIComponent(order.billId)}`}>
              View bill and pay
            </ButtonLink>
          )}
          <CancelOrder order={order} />
        </>
      )}
      <ButtonLink to={base} variant="secondary">
        Back to the menu
      </ButtonLink>
    </ScreenLayout>
  );
}
