// Frame around the customer pages. Checks the table code from the QR first.

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Outlet, ScrollRestoration, useParams } from 'react-router';
import { ScreenLayout, Spinner } from '../../design-system';
import { startTableSession } from '../../lib/api/customer';
import type { TableSession } from '../../lib/api/schemas';
import { useCart } from './cart';
import type { CustomerContext } from './context';
import { useLiveUpdates } from './live';
import { defaultQuery } from './menuView';
import { Problem } from './Problem';
import { useTapGuard } from '../../shared/tapGuard';

const SESSION_STALE_MS = 5 * 60_000;

export function CustomerScreen() {
  useTapGuard();
  // The token is only ever sent to the backend. The restaurant and table come from its answer.
  const { tableToken = '' } = useParams();
  const session = useQuery({
    queryKey: ['customer', 'session', tableToken],
    queryFn: ({ signal }) => startTableSession(tableToken, signal),
    staleTime: SESSION_STALE_MS,
  });

  if (!session.data) {
    return (
      <ScreenLayout title="Menu" width="narrow">
        {session.isError ? (
          <Problem error={session.error} onRetry={() => void session.refetch()} />
        ) : (
          <Spinner label="Checking your table" />
        )}
      </ScreenLayout>
    );
  }

  // The key starts everything afresh if the visit changes, so one cart never appears in another.
  return <Visit key={session.data.sessionId} session={session.data} tableToken={tableToken} />;
}

function Visit({ session, tableToken }: { session: TableSession; tableToken: string }) {
  const cart = useCart(session.sessionId);
  const connection = useLiveUpdates(session.sessionId);
  const [menuQuery, setMenuQuery] = useState(defaultQuery);
  const context: CustomerContext = {
    session,
    cart,
    connection,
    menuQuery,
    setMenuQuery,
    base: `/t/${encodeURIComponent(tableToken)}`,
  };

  return (
    <>
      {/* Returning to a page, by Back or by a link, returns to where the customer had scrolled. */}
      <ScrollRestoration getKey={(location) => location.pathname} />
      <Outlet context={context} />
    </>
  );
}
