// The UPI QR code held up at the counter for one bill. Showing it does not mean it has been paid:
// the owner still checks that the money arrived.

import { Button, Modal, Spinner } from '../../design-system';
import type { OwnerBill } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { QrCode } from '../../shared/QrCode';
import styles from './Owner.module.css';

interface CounterQrProps {
  /** The bill being shown, or undefined when the pop-up is closed. */
  bill: OwnerBill | undefined;
  currency: string;
  /** True while the backend is being asked for the code. */
  starting: boolean;
  onClose: () => void;
}

function Code({ bill, currency, starting }: Omit<CounterQrProps, 'onClose'> & { bill: OwnerBill }) {
  if (bill.status !== 'UNPAID' && bill.status !== 'PENDING') return <p>This bill is paid.</p>;

  // Only a payment that is still waiting has a code, so an old one is never held up.
  const payment = bill.payments.find((one) => one.status === 'PENDING');
  const step = payment?.nextStep;
  if (!payment || step?.type !== 'OPEN_UPI_APP') {
    return starting ? (
      <Spinner />
    ) : (
      <p>This code is no longer waiting. Close this and show it again.</p>
    );
  }

  const amount = formatMoney(payment.amount, currency);
  const until =
    payment.expiresAt &&
    new Date(payment.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div className={styles.counterQr}>
      <p className={styles.figure}>{amount}</p>
      <QrCode text={step.uri} label={`UPI QR code to pay ${amount}`} className={styles.upiCode} />
      <p className={styles.muted}>
        When the money shows in your UPI app or bank, close this and press “Mark as paid”.
        {until && ` The code ends at ${until}.`}
      </p>
    </div>
  );
}

export function CounterQr({ bill, currency, starting, onClose }: CounterQrProps) {
  return (
    <Modal
      open={bill !== undefined}
      title={bill ? `UPI QR for table ${bill.tableLabel}` : ''}
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {bill && <Code bill={bill} currency={currency} starting={starting} />}
    </Modal>
  );
}
