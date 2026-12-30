// The bill, paying it, and the receipt.

import { useParams } from 'react-router';
import { ButtonLink, EmptyState, ScreenLayout, Spinner, StatusBadge } from '../../design-system';
import { errorCode } from '../../lib/api';
import type { Bill } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { billStatuses, methodLabels, wasPaid } from './billStatus';
import { useCustomer } from './context';
import { PayBill } from './PayBill';
import { PendingPayment } from './PendingPayment';
import { Problem } from './Problem';
import { useBill } from './queries';
import { dateAndTime } from './time';
import { Totals } from './Totals';
import styles from './Order.module.css';

const refundStatuses = {
  REQUESTED: 'asked for',
  PROCESSING: 'on its way',
  SUCCEEDED: 'sent',
  FAILED: 'failed: please ask staff',
};

/** What happened last time, when a payment did not go through. */
function LastAttempt({ bill }: { bill: Bill }) {
  const last = bill.payments.at(-1);
  if (bill.status !== 'UNPAID' || !last) return null;
  return (
    <p role="status">
      {last.status === 'CANCELLED'
        ? 'You stopped the last payment.'
        : 'The last payment did not go through. You can try again.'}{' '}
      If money has left your account, show this screen to a member of staff.
    </p>
  );
}

function Receipt({ bill }: { bill: Bill }) {
  const { session } = useCustomer();
  const { name, instagramUrl, googleReviewUrl } = session.restaurant;
  const payment = bill.payments.find((candidate) => candidate.status === 'SUCCEEDED');

  return (
    <section className={styles.stack} aria-label="Receipt">
      <dl className={styles.totals}>
        {[
          ['Restaurant', name],
          ['Table', session.table.label],
          ['Receipt number', bill.receiptNumber],
          ['Paid by', payment && methodLabels[payment.method]],
          ['Paid on', payment?.paidAt && dateAndTime(payment.paidAt)],
          ['Reference', payment?.transactionReference],
        ].map(
          ([label, value]) =>
            value && (
              <div key={label} className={styles.totalRow}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {(instagramUrl || googleReviewUrl) && (
        <p className={styles.links}>
          {instagramUrl && (
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
              Follow on Instagram
            </a>
          )}
          {googleReviewUrl && (
            <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer">
              Leave a Google review
            </a>
          )}
        </p>
      )}
    </section>
  );
}

export function BillPage() {
  const { billId = '' } = useParams();
  const { session, base } = useCustomer();
  const { currency } = session.restaurant;
  const query = useBill(billId);
  const bill = query.data;
  const pending = bill?.payments.find((payment) => payment.status === 'PENDING');

  return (
    <ScreenLayout title={bill && wasPaid(bill.status) ? 'Receipt' : 'Your bill'} width="narrow">
      {query.isPending && <Spinner label="Loading your bill" />}
      {query.isError &&
        (errorCode(query.error) === 'NOT_FOUND' ? (
          <EmptyState title="There is nothing to pay here" />
        ) : (
          !bill && <Problem error={query.error} onRetry={() => void query.refetch()} />
        ))}
      {bill && errorCode(query.error) !== 'NOT_FOUND' && (
        <>
          <div role="status">
            <StatusBadge {...billStatuses[bill.status]} />
          </div>
          <ul className={styles.summary}>
            {bill.lines.map((line, index) => (
              <li key={index} className={styles.totalRow}>
                <span>
                  {line.quantity} × {line.name}
                  {line.options.length > 0 && (
                    <span className={styles.muted}>
                      {' '}
                      ({line.options.map((option) => option.name).join(', ')})
                    </span>
                  )}
                </span>
                <span>{formatMoney(line.lineTotal, currency)}</span>
              </li>
            ))}
          </ul>
          <Totals totals={bill} currency={currency} />

          {bill.refunds.map((refund, index) => (
            <p key={index} role="status">
              Refund of {formatMoney(refund.amount, currency)}: {refundStatuses[refund.status]}.
            </p>
          ))}
          <LastAttempt bill={bill} />
          {/* The key gives a fresh form after each payment that did not go through. */}
          {bill.status === 'UNPAID' && <PayBill key={bill.payments.length} bill={bill} />}
          {pending && <PendingPayment billId={bill.id} payment={pending} />}
          {wasPaid(bill.status) && <Receipt bill={bill} />}
        </>
      )}
      <ButtonLink to={`${base}/orders`} variant="secondary">
        All orders and bills
      </ButtonLink>
      <ButtonLink to={base} variant="secondary">
        Back to the menu
      </ButtonLink>
    </ScreenLayout>
  );
}
