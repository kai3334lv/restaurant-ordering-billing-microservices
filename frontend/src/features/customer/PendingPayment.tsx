// Payment started but not confirmed yet.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, Modal } from '../../design-system';
import { userMessage } from '../../lib/api';
import { cancelPayment } from '../../lib/api/customer';
import type { Payment } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { useCustomer } from './context';
import { billKey, billsKey } from './queries';
import { clockTime } from './time';
import styles from './Order.module.css';

function NextStep({ payment, currency }: { payment: Payment; currency: string }) {
  const step = payment.nextStep;
  if (step?.type === 'OPEN_UPI_APP') {
    return (
      <a className={styles.payLink} href={step.uri}>
        Open your UPI app
      </a>
    );
  }
  if (step?.type === 'REDIRECT') {
    return (
      <a className={styles.payLink} href={step.url}>
        Continue to card payment
      </a>
    );
  }
  return (
    <p>
      Please pay <strong>{formatMoney(payment.amount, currency)}</strong> at the counter. A member
      of staff will mark it as paid.
    </p>
  );
}

export function PendingPayment({ billId, payment }: { billId: string; payment: Payment }) {
  const { session } = useCustomer();
  const { sessionId } = session;
  const [asking, setAsking] = useState(false);
  const queryClient = useQueryClient();
  const abandon = useMutation({
    mutationFn: () => cancelPayment(sessionId, payment.id),
    onSuccess: () => setAsking(false),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: billKey(sessionId, billId) }),
        queryClient.invalidateQueries({ queryKey: billsKey(sessionId) }),
      ]),
  });

  return (
    <section className={styles.stack} aria-label="Payment in progress">
      <NextStep payment={payment} currency={session.restaurant.currency} />
      {payment.nextStep?.type !== 'PAY_AT_COUNTER' && (
        <p className={styles.muted}>
          This page shows it as paid once it is confirmed.
          {payment.expiresAt && ` This attempt ends at ${clockTime(payment.expiresAt)}.`}
        </p>
      )}
      <Button
        variant="secondary"
        onClick={() => {
          abandon.reset();
          setAsking(true);
        }}
      >
        Choose another way to pay
      </Button>
      <Modal
        open={asking}
        title="Stop this payment?"
        onClose={() => setAsking(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Keep waiting
            </Button>
            <Button variant="danger" loading={abandon.isPending} onClick={() => abandon.mutate()}>
              Yes, stop it
            </Button>
          </>
        }
      >
        <p>If you have already paid, keep waiting or show this screen to a member of staff.</p>
        {abandon.isError && (
          <p className={styles.error} role="alert">
            <span aria-hidden="true">⚠ </span>
            {userMessage(abandon.error)}
          </p>
        )}
      </Modal>
    </section>
  );
}
