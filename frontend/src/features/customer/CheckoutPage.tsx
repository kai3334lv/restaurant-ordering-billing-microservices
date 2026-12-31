// Last check before ordering. Sends the total seen, so a price change is caught.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, ButtonLink, ScreenLayout, Spinner } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { placeOrder } from '../../lib/api/customer';
import type { NewOrder } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { playOrderChime } from '../../shared/orderChime';
import { unlockSound } from '../../shared/sound';
import { toCartItems } from './cart';
import { useCustomer } from './context';

import { newQuote, orderMessage } from './orderErrors';
import { forgetAttempt, orderAttempt, wasRefused, type Attempt } from './pendingOrder';
import { menuKey, orderKey, quoteKey, useQuote } from './queries';
import { RewardNote } from './RewardNote';
import { Totals } from './Totals';
import styles from './Order.module.css';

export function CheckoutPage() {
  const { session, cart, base } = useCustomer();
  const { sessionId } = session;
  const { currency, acceptingOrders } = session.restaurant;
  const items = toCartItems(cart.lines);
  const quote = useQuote(items);
  const [instructions, setInstructions] = useState('');
  // The first total shown here, to point out a price that changes while the customer is looking.
  const [firstTotal, setFirstTotal] = useState<number>();
  if (firstTotal === undefined && quote.data && !quote.isPlaceholderData) {
    setFirstTotal(quote.data.total);
  }
  const totalChanged = firstTotal !== undefined && quote.data?.total !== firstTotal;
  const instructionsId = useId();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // The button greys out only after the screen redraws; this stops a second tap before that. It is
  // released only if the order fails: after success the customer is leaving this page.
  const sending = useRef(false);

  const order = useMutation({
    mutationFn: (attempt: Attempt<NewOrder>) => placeOrder(sessionId, attempt.body, attempt.key),
    onSuccess: async (placed) => {
      // Only now: the sound means the order has arrived, not just that a button was tapped.
      playOrderChime();
      forgetAttempt(sessionId);
      queryClient.setQueryData(orderKey(sessionId, placed.id), placed);
      // Leave first, then empty the cart, so that "your cart is empty" never flashes up.
      await navigate(`${base}/orders/${encodeURIComponent(placed.id)}`, { replace: true });
      cart.clear();
    },
    onError: async (error) => {
      sending.current = false;
      if (wasRefused(error)) forgetAttempt(sessionId);
      // Show the new price. The customer has to tap again to accept it.
      const changed = newQuote(error);
      if (changed) queryClient.setQueryData(quoteKey(sessionId, items), changed);
      if (errorCode(error) === 'ITEM_UNAVAILABLE') {
        await navigate(`${base}/cart`, {
          replace: true,
          state: { notice: 'Something in your cart has sold out. Nothing was ordered.' },
        });
        await queryClient.invalidateQueries({ queryKey: menuKey(sessionId) });
      }
    },
  });

  // The cart is where an empty cart, a sold-out dish or a changed choice can be sorted out.
  const cartProblem = ['ITEM_UNAVAILABLE', 'INVALID_OPTIONS'].includes(
    errorCode(quote.error) ?? '',
  );
  // Not while an order is being sent: its own handling decides where to go.
  if ((cart.lines.length === 0 || cartProblem) && !order.isPending && !order.isSuccess) {
    const notice = cartProblem
      ? 'Something in your cart has changed or sold out. Nothing was ordered.'
      : undefined;
    return <Navigate to={`${base}/cart`} replace state={{ notice }} />;
  }

  const submit = () => {
    if (!quote.data || sending.current) return;
    sending.current = true;
    unlockSound();
    order.mutate(
      orderAttempt(sessionId, {
        items,
        specialInstructions: instructions.trim(),
        expectedTotal: quote.data.total,
      }),
    );
  };

  return (
    <ScreenLayout title="Checkout" width="narrow">
      <ButtonLink to={`${base}/cart`} variant="secondary" className={styles.back}>
        Back to your cart
      </ButtonLink>
      <p>
        Ordering for <strong>table {session.table.label}</strong>.
      </p>

      {quote.isPending && cart.lines.length > 0 && <Spinner label="Working out the total" />}
      {quote.isError && (
        <div className={styles.stack} role="alert">
          <p className={styles.error}>{userMessage(quote.error)}</p>
          <Button variant="secondary" onClick={() => void quote.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {quote.data && !quote.isError && (
        <>
          <ul className={styles.summary}>
            {quote.data.lines.map((line, index) => (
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
          <Totals totals={quote.data} currency={currency} />
          <RewardNote />
        </>
      )}

      {session.limits.maxInstructionsLength > 0 && (
        <div className={styles.stack}>
          <label htmlFor={instructionsId}>Special instructions (optional)</label>
          <textarea
            id={instructionsId}
            className={styles.textarea}
            rows={3}
            value={instructions}
            maxLength={session.limits.maxInstructionsLength}
            onChange={(event) => setInstructions(event.target.value)}
          />
        </div>
      )}

      <p className={styles.muted}>
        Staff confirm the first order of a visit before the kitchen gets it. You pay afterwards.
      </p>
      {!acceptingOrders && <p role="status">The restaurant is not taking orders right now.</p>}
      {totalChanged && !order.isError && (
        <p className={styles.error} role="alert">
          <span aria-hidden="true">⚠ </span>
          Prices have changed. Check the new total before you order.
        </p>
      )}
      {order.isError && errorCode(order.error) !== 'ITEM_UNAVAILABLE' && (
        <p className={styles.error} role="alert">
          <span aria-hidden="true">⚠ </span>
          {orderMessage(order.error)}
        </p>
      )}
      <Button
        size="lg"
        loading={order.isPending}
        disabled={!quote.data || quote.isError || quote.isFetching || !acceptingOrders}
        onClick={submit}
        data-tap-guard
      >
        Place order
      </Button>
    </ScreenLayout>
  );
}
