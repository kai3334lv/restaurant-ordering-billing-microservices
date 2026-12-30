// The cart. Prices come from the backend.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { Button, ButtonLink, Card, EmptyState, ScreenLayout, Spinner } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import type { Menu } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { toCartItems, type CartLine } from './cart';
import { useCustomer } from './context';
import { refusedIds } from './orderErrors';
import { menuKey, useMenu, useQuote } from './queries';
import { QuantityPicker } from './QuantityPicker';
import { RewardNote } from './RewardNote';
import { Totals } from './Totals';
import styles from './Order.module.css';

function describe(menu: Menu | undefined, line: CartLine) {
  const item = menu?.items.find((dish) => dish.id === line.menuItemId);
  const options = item?.optionGroups.flatMap((group) => group.options) ?? [];
  const chosen = line.optionIds.map((id) => options.find((option) => option.id === id));
  return {
    name: item?.name ?? 'A dish that is no longer on the menu',
    options: chosen.flatMap((option) => (option ? [option.name] : [])),
    // Sold out or removed since it was added to the cart.
    gone: menu !== undefined && (!item?.available || chosen.some((option) => !option?.available)),
  };
}

export function CartPage() {
  const { session, cart, base } = useCustomer();
  const { sessionId } = session;
  const { currency, acceptingOrders } = session.restaurant;
  const menu = useMenu();
  const quote = useQuote(toCartItems(cart.lines));
  const queryClient = useQueryClient();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  const refused = refusedIds(quote.error);
  // A refusal means the menu on this phone is out of date.
  const code = errorCode(quote.error);
  useEffect(() => {
    if (code) void queryClient.invalidateQueries({ queryKey: menuKey(sessionId) });
  }, [code, queryClient, sessionId]);

  const rows = cart.lines.map((line, index) => {
    const details = describe(menu.data, line);
    return {
      line,
      ...details,
      gone: details.gone || [line.menuItemId, ...line.optionIds].some((id) => refused.includes(id)),
      // Quote lines come back in the order sent. An old quote does not match a changed cart.
      price: quote.isPlaceholderData || quote.isError ? undefined : quote.data?.lines[index],
    };
  });
  const blocked = rows.some((row) => row.gone);
  const ready = quote.data && !quote.isFetching && !quote.isError && !blocked && acceptingOrders;

  return (
    <ScreenLayout title="Your cart" width="narrow">
      <ButtonLink to={base} variant="secondary" className={styles.back}>
        Back to the menu
      </ButtonLink>
      {notice && (
        <p className={styles.error} role="alert">
          <span aria-hidden="true">⚠ </span>
          {notice}
        </p>
      )}
      {cart.lines.length === 0 ? (
        <EmptyState title="Your cart is empty" description="Add a dish from the menu." />
      ) : (
        <>
          <ul className={styles.lines}>
            {rows.map(({ line, name, options, gone, price }) => (
              <li key={line.key}>
                <Card className={styles.stack}>
                  <div className={styles.lineHead}>
                    <h2 className={styles.lineName}>{name}</h2>
                    {price && <p>{formatMoney(price.lineTotal, currency)}</p>}
                  </div>
                  {options.length > 0 && <p className={styles.muted}>{options.join(' · ')}</p>}
                  {line.note && <p className={styles.muted}>Note: {line.note}</p>}
                  {gone && (
                    <p className={styles.error}>
                      <span aria-hidden="true">⚠ </span>
                      No longer available. Please remove it.
                    </p>
                  )}
                  <div className={styles.lineActions}>
                    <QuantityPicker
                      label={name}
                      value={line.quantity}
                      max={session.limits.maxQuantity}
                      onChange={(quantity) => cart.setQuantity(line.key, quantity)}
                    />
                    <Button
                      variant="secondary"
                      aria-label={`Remove ${name}`}
                      data-tap-guard
                      onClick={() => cart.remove(line.key)}
                    >
                      Remove
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>

          {quote.isPending && <Spinner label="Working out the total" />}
          {quote.isError && !blocked && (
            <div className={styles.stack} role="alert">
              <p className={styles.error}>
                <span aria-hidden="true">⚠ </span>
                {code === 'INVALID_OPTIONS'
                  ? 'The choices for a dish have changed. Remove it and add it again.'
                  : userMessage(quote.error)}
              </p>
              <Button variant="secondary" onClick={() => void quote.refetch()}>
                Try again
              </Button>
            </div>
          )}
          {quote.data && !quote.isError && <Totals totals={quote.data} currency={currency} />}
          <RewardNote />

          {!acceptingOrders && <p role="status">The restaurant is not taking orders right now.</p>}
          {ready ? (
            <ButtonLink to={`${base}/checkout`} size="lg">
              Go to checkout
            </ButtonLink>
          ) : (
            <Button size="lg" disabled>
              Go to checkout
            </Button>
          )}
        </>
      )}
    </ScreenLayout>
  );
}
