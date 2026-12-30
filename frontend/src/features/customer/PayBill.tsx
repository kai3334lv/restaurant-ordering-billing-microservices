// Choose how to pay. Paid only when the backend says so.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { startPayment } from '../../lib/api/customer';
import type { Bill, NewPayment, PaymentMethod } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { methodLabels } from './billStatus';
import { useCustomer } from './context';
import { forgetPaymentAttempt, paymentAttempt, wasRefused, type Attempt } from './pendingOrder';
import { billKey, billsKey } from './queries';
import styles from './Order.module.css';

function failureMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'AMOUNT_CHANGED':
      return 'The bill has changed. Check the new total, then pay.';
    case 'PAYMENT_ALREADY_PENDING':
      return 'A payment is already waiting for this bill.';
    case 'BILL_ALREADY_PAID':
      return 'This bill has already been paid.';
    case undefined:
      return 'We could not confirm that the payment started. Try again: it will not start twice.';
    default:
      return userMessage(error);
  }
}

export function PayBill({ bill }: { bill: Bill }) {
  const { session } = useCustomer();
  const { sessionId, paymentMethods } = session;
  const { currency } = session.restaurant;
  const [method, setMethod] = useState<PaymentMethod | undefined>(paymentMethods[0]);
  const queryClient = useQueryClient();
  const sending = useRef(false);

  const pay = useMutation({
    mutationFn: (attempt: Attempt<NewPayment>) =>
      startPayment(sessionId, bill.id, attempt.body, attempt.key),
    // Whether it worked or not, the backend's bill is the truth.
    onSettled: async (_payment, error) => {
      if (!error || wasRefused(error)) forgetPaymentAttempt(sessionId, bill.id);
      // Released only after a failure. After success this form leaves the screen, and it must not
      // accept a second tap before it has gone.
      if (error) sending.current = false;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: billKey(sessionId, bill.id) }),
        queryClient.invalidateQueries({ queryKey: billsKey(sessionId) }),
      ]);
    },
  });

  if (!method) return <p>Please pay a member of staff at the counter.</p>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (sending.current) return;
    sending.current = true;
    pay.mutate(paymentAttempt(sessionId, bill.id, { method, expectedAmount: bill.total }));
  };

  return (
    <form className={styles.stack} onSubmit={submit}>
      <fieldset className={styles.group}>
        <legend>How would you like to pay?</legend>
        {paymentMethods.map((choice) => (
          <label key={choice} className={styles.option}>
            <input
              type="radio"
              name="method"
              checked={method === choice}
              onChange={() => setMethod(choice)}
            />
            {methodLabels[choice]}
          </label>
        ))}
      </fieldset>
      {pay.isError && (
        <p className={styles.error} role="alert">
          <span aria-hidden="true">⚠ </span>
          {failureMessage(pay.error)}
        </p>
      )}
      <Button type="submit" size="lg" loading={pay.isPending} data-tap-guard>
        Pay {formatMoney(bill.total, currency)}
      </Button>
    </form>
  );
}
