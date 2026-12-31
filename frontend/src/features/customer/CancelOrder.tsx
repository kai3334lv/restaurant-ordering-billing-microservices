// Cancel an order, only before the restaurant accepts it.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, Modal } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { cancelOrder } from '../../lib/api/customer';
import type { Order } from '../../lib/api/schemas';
import { useCustomer } from './context';
import { orderKey, ordersKey } from './queries';
import styles from './Order.module.css';

function failureMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'ORDER_NOT_CANCELLABLE':
      return 'The restaurant has already accepted your order, so it cannot be cancelled here.';
    case 'VERSION_CONFLICT':
      return 'Your order has just changed. Check it, then try again.';
    case 'PAYMENT_ALREADY_PENDING':
      return 'A payment is in progress, so the order cannot be cancelled now.';
    case undefined:
      return 'We could not confirm the cancellation. Please try again.';
    default:
      return userMessage(error);
  }
}

export function CancelOrder({ order }: { order: Order }) {
  const { session } = useCustomer();
  const { sessionId } = session;
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => cancelOrder(sessionId, order.id, order.version),
    onSuccess: (cancelled) => {
      queryClient.setQueryData(orderKey(sessionId, order.id), cancelled);
      void queryClient.invalidateQueries({ queryKey: ordersKey(sessionId) });
      setOpen(false);
    },
    // Whatever went wrong, show where the order stands now.
    onError: () => queryClient.invalidateQueries({ queryKey: orderKey(sessionId, order.id) }),
  });
  const allowed = order.status === 'PLACED';
  if (!allowed && !open) return null;

  const close = () => setOpen(false);

  return (
    <>
      {allowed && (
        <Button
          variant="secondary"
          onClick={() => {
            cancel.reset();
            setOpen(true);
          }}
        >
          Cancel order
        </Button>
      )}
      <Modal
        // Closes by itself once the order shows as cancelled, even if the reply was lost.
        open={open && order.status !== 'CANCELLED'}
        title={`Cancel order ${order.orderNumber}?`}
        onClose={close}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              {allowed ? 'Keep my order' : 'Close'}
            </Button>
            {allowed && (
              <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
                Yes, cancel it
              </Button>
            )}
          </>
        }
      >
        {allowed ? (
          <p>
            The restaurant has not accepted it yet. Cancelling removes the whole order. If you have
            already paid, the restaurant's staff will arrange the refund.
          </p>
        ) : (
          <p role="alert">
            The restaurant has already dealt with this order, so it cannot be cancelled here. Please
            ask a member of staff.
          </p>
        )}
        {allowed && cancel.isError && (
          <p className={styles.error} role="alert">
            <span aria-hidden="true">⚠ </span>
            {failureMessage(cancel.error)}
          </p>
        )}
      </Modal>
    </>
  );
}
