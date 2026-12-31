// Rejecting a new order, or cancelling one already accepted. The customer is told why.

import { useState } from 'react';
import { Button, Modal } from '../../design-system';
import { changeStatus } from '../../lib/api/kitchen';
import type { KitchenOrder } from '../../lib/api/schemas';
import styles from './Kitchen.module.css';
import { useKitchenAction } from './useKitchen';

const REASONS = [
  'Out of an ingredient.',
  'The kitchen is too busy right now.',
  'We cannot do what was asked.',
];

export function RefuseDialog({
  order,
  onClose,
}: {
  order: KitchenOrder | null;
  onClose: () => void;
}) {
  const action = useKitchenAction();
  const [reason, setReason] = useState(REASONS[0]!);
  const fresh = order?.status === 'PLACED';
  const verb = fresh ? 'Reject' : 'Cancel';

  const refuse = () => {
    if (!order) return;
    const to = fresh ? 'REJECTED' : 'CANCELLED';
    action.mutate(() => changeStatus(order.id, { to, expectedVersion: order.version, reason }), {
      onSettled: onClose,
    });
  };

  return (
    <Modal
      open={order !== null}
      title={order ? `${verb} order ${order.orderNumber}?` : ''}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep the order
          </Button>
          <Button variant="danger" loading={action.isPending} onClick={refuse}>
            {verb} it
          </Button>
        </>
      }
    >
      <fieldset className={styles.reasons}>
        <legend>What should table {order?.tableLabel} be told?</legend>
        {REASONS.map((choice) => (
          <label key={choice}>
            <input
              type="radio"
              name="reason"
              checked={reason === choice}
              onChange={() => setReason(choice)}
            />
            {choice}
          </label>
        ))}
      </fieldset>
    </Modal>
  );
}
