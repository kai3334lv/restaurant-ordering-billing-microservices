// Gives money back on a paid bill: all of it or a part, with the reason why.

import { useRef, useState, type FormEvent } from 'react';
import { Button, Modal, TextField } from '../../design-system';
import { errorCode, wasRefused } from '../../lib/api';
import { refundBill } from '../../lib/api/owner';
import type { OwnerBill, RefundRequest } from '../../lib/api/schemas';
import { formatMoney, toPaise } from '../../shared/money';
import { randomId } from '../../shared/randomId';
import { problem, useOwnerAction } from './common';
import styles from './Owner.module.css';
import { askedBack, leftToRefund } from './refunds';

function failure(error: unknown) {
  if (!wasRefused(error)) {
    return 'We could not confirm the refund. Press the button again: it will not be paid twice.';
  }
  const changed = ['VERSION_CONFLICT', 'AMOUNT_CHANGED'].includes(errorCode(error) ?? '');
  return changed ? 'This bill has just changed. Check it and try again.' : problem(error);
}

export function RefundDialog({
  bill,
  currency,
  onClose,
}: {
  bill: OwnerBill;
  currency: string;
  onClose: () => void;
}) {
  // What is owed for a cancelled order goes back exactly; otherwise any part can.
  const asked = askedBack(bill);
  const left = leftToRefund(bill);
  const [typed, setTyped] = useState(() => ((asked || left) / 100).toFixed(2));
  const [reason, setReason] = useState(asked ? 'Order cancelled.' : '');
  const [tried, setTried] = useState(false);
  /**
   * Each refund that has been sent, by amount and reason, until the server says no to it. Sending
   * one again repeats it exactly, so it cannot pay a second time, even after trying another.
   */
  const attempts = useRef(new Map<string, { key: string; request: RefundRequest }>());
  const action = useOwnerAction({ quiet: true });

  const amount = asked || toPaise(typed);
  const money = (value: number) => formatMoney(value, currency);
  const errors = {
    amount:
      amount > 0 && (asked || amount <= left) ? undefined : `Type an amount up to ${money(left)}.`,
    reason: reason.trim() ? undefined : 'Say why, in a few words.',
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const what = `${amount} ${reason.trim()}`;
    let attempt = attempts.current.get(what);
    // The same refund again is not checked again: if it did go through, less is left now.
    if (!attempt) {
      if (errors.amount || errors.reason) return;
      const request = { amount, reason: reason.trim(), expectedVersion: bill.version };
      attempt = { key: randomId(), request };
      attempts.current.set(what, attempt);
    }
    const { request, key } = attempt;
    action.mutate(() => refundBill(bill.id, request, key), {
      onSuccess: onClose,
      onError: (error) => {
        if (wasRefused(error)) attempts.current.delete(what);
      },
    });
  };

  return (
    <Modal open title={`Refund to table ${bill.tableLabel}`} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <p>The bill was {money(bill.total)}. A refund cannot be undone.</p>
        <TextField
          label="Amount in rupees"
          hint={asked ? 'Owed for the cancelled order.' : `Up to ${money(left)}`}
          value={typed}
          inputMode="decimal"
          readOnly={asked > 0}
          error={tried ? errors.amount : undefined}
          onChange={(event) => setTyped(event.target.value)}
        />
        <TextField
          label="Reason"
          hint="Such as: cold food. The customer does not see it."
          value={reason}
          maxLength={100}
          error={tried ? errors.reason : undefined}
          onChange={(event) => setReason(event.target.value)}
        />
        {action.isError && (
          <p className={styles.error} role="alert">
            {failure(action.error)}
          </p>
        )}
        <Button type="submit" variant="danger" loading={action.isPending}>
          {amount > 0 ? `Refund ${money(amount)}` : 'Refund'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep it as it is
        </Button>
      </form>
    </Modal>
  );
}
