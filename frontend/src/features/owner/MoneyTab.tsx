// Bills and money: what came in today, what is still owed, and refunds.

import { useState } from 'react';
import { EmptyState, StatusBadge, type StatusTone } from '../../design-system';
import { getOwnerBills, markBillPaid, startCounterUpi } from '../../lib/api/owner';
import type { Bill, OwnerBill } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import {
  Confirm,
  LongList,
  Loaded,
  Quiet,
  useOwnerAction,
  useOwnerData,
  type Question,
} from './common';
import { CounterQr } from './CounterQr';
import styles from './Owner.module.css';
import { RefundDialog } from './RefundDialog';
import { askedBack, leftToRefund } from './refunds';

const statuses: Record<Bill['status'], { label: string; tone: StatusTone }> = {
  UNPAID: { label: 'Not paid', tone: 'neutral' },
  PENDING: { label: 'Waiting', tone: 'active' },
  PAID: { label: 'Paid', tone: 'done' },
  PARTIALLY_REFUNDED: { label: 'Partly refunded', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'danger' },
};

const owing = (bill: OwnerBill) => bill.status === 'UNPAID' || bill.status === 'PENDING';
const needsStaff = (bill: OwnerBill) => owing(bill) || askedBack(bill) > 0;
const payingByCard = (bill: OwnerBill) =>
  bill.payments.some((one) => one.status === 'PENDING' && one.method === 'CARD');
const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** Money kept from a paid bill: its total less what has gone back. */
const kept = (bill: OwnerBill) =>
  bill.total -
  sum(bill.refunds.filter((one) => one.status === 'SUCCEEDED').map((one) => one.amount));

/** By the day the money came in, as the Sales tab counts it. */
const paidToday = (bill: OwnerBill) => {
  const paidAt = bill.payments.find((one) => one.status === 'SUCCEEDED')?.paidAt;
  return Boolean(paidAt) && new Date(paidAt!).toDateString() === new Date().toDateString();
};

export function MoneyTab({ currency, canRefund }: { currency: string; canRefund: boolean }) {
  const query = useOwnerData('bills', getOwnerBills);
  const [question, setQuestion] = useState<Question | null>(null);
  /** The bill money is being given back on. */
  const [refunding, setRefunding] = useState<string | null>(null);
  /** The bill whose QR code is on show. */
  const [showing, setShowing] = useState<string | null>(null);
  const action = useOwnerAction();
  const money = (amount: number) => formatMoney(amount, currency);

  const row = (bill: OwnerBill) => {
    const asked = askedBack(bill);
    const refundable = asked || leftToRefund(bill);
    return (
      <li key={bill.id} className={styles.item}>
        <div className={styles.main}>
          <p className={styles.name}>
            Table {bill.tableLabel} · {money(bill.total)}
          </p>
          <p className={styles.muted}>
            {bill.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}
          </p>
          {asked > 0 && <p className={styles.error}>Refund asked for: {money(asked)}</p>}
          {bill.refunds
            .filter((one) => one.status === 'SUCCEEDED')
            .map((one, index) => (
              <p key={index} className={styles.muted}>
                Refunded {money(one.amount)}
                {one.reason && `: ${one.reason}`}
              </p>
            ))}
        </div>
        <div className={styles.actions}>
          <StatusBadge {...statuses[bill.status]} />
          {owing(bill) && !payingByCard(bill) && (
            <Quiet
              label={`Show UPI QR for table ${bill.tableLabel}, ${money(bill.total)}`}
              onClick={() => {
                setShowing(bill.id);
                action.mutate(() => startCounterUpi(bill.id), {
                  // Refused: the pop-up would have nothing to show.
                  onError: () => setShowing(null),
                });
              }}
            >
              Show UPI QR
            </Quiet>
          )}
          {owing(bill) && (
            <Quiet
              // Starts with the visible words, so that voice control finds the button by them.
              label={`Mark as paid: table ${bill.tableLabel}, ${money(bill.total)}`}
              onClick={() =>
                setQuestion({
                  title: 'Has the money arrived?',
                  message: `${money(bill.total)} from table ${bill.tableLabel}. Check it before marking the bill as paid.`,
                  answer: 'Mark as paid',
                  run: () => markBillPaid(bill.id),
                })
              }
            >
              Mark as paid
            </Quiet>
          )}
          {canRefund && refundable > 0 && (
            <Quiet
              danger
              label={`Refund table ${bill.tableLabel}, ${money(bill.total)}`}
              onClick={() => setRefunding(bill.id)}
            >
              Refund
            </Quiet>
          )}
        </div>
      </li>
    );
  };

  return (
    <Loaded query={query}>
      {({ bills }) => (
        <>
          <dl className={styles.figures}>
            <div>
              <dt className={styles.muted}>Received today</dt>
              <dd className={styles.figure}>{money(sum(bills.filter(paidToday).map(kept)))}</dd>
            </div>
            <div>
              <dt className={styles.muted}>Still to collect</dt>
              <dd className={styles.figure}>
                {money(sum(bills.filter(owing).map((bill) => bill.total)))}
              </dd>
            </div>
          </dl>
          {bills.length === 0 ? (
            <EmptyState title="No bills yet" />
          ) : (
            // However old, a bill that is owed or has a refund asked for is never tucked away.
            <LongList items={bills} row={row} always={needsStaff} />
          )}
          <Confirm question={question} onClose={() => setQuestion(null)} />
          {bills
            .filter((bill) => bill.id === refunding)
            .map((bill) => (
              <RefundDialog
                key={bill.id}
                bill={bill}
                currency={currency}
                onClose={() => setRefunding(null)}
              />
            ))}
          <CounterQr
            bill={bills.find((bill) => bill.id === showing)}
            currency={currency}
            starting={action.isPending}
            onClose={() => setShowing(null)}
          />
        </>
      )}
    </Loaded>
  );
}
