// Frame around the customer pages. Checks the table code from the QR first.

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EmptyState, ErrorState, ScreenLayout, Spinner } from '../../design-system';
import { ApiError, errorCode, userMessage } from '../../lib/api';
import { getMenu, startTableSession } from '../../lib/api/customer';
import { MenuBrowser } from './MenuBrowser';
import { RestaurantHeader } from './RestaurantHeader';

const SESSION_STALE_MS = 5 * 60_000;

/** Problems with the table itself, where trying again cannot help. */
const tableProblems: Record<string, { title: string; description: string }> = {
  TABLE_CODE_INVALID: {
    title: 'This QR code does not work',
    description: 'It may have been replaced. Please ask a member of staff.',
  },
  TABLE_UNAVAILABLE: {
    title: 'This table is not taking orders',
    description: 'Please ask a member of staff.',
  },
  SESSION_EXPIRED: {
    title: 'Please scan the QR code again',
    description: 'Your visit has timed out.',
  },
};

function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (error instanceof ApiError && error.kind === 'not-configured') {
    return (
      <EmptyState
        title="Ordering is not connected yet"
        description="We cannot check your table or load the menu. Please order with a member of staff."
      />
    );
  }
  const code = errorCode(error);
  const known = code && Object.hasOwn(tableProblems, code) ? tableProblems[code] : undefined;
  if (known) return <EmptyState {...known} />;
  return <ErrorState description={userMessage(error)} onRetry={onRetry} />;
}

export function CustomerScreen() {
  // The token is only ever sent to the backend. The restaurant and table come from its answer.
  const { tableToken = '' } = useParams();
  // Step 1: send the code from the QR to the backend and get the restaurant and table.
  const session = useQuery({
    queryKey: ['customer', 'session', tableToken],
    queryFn: ({ signal }) => startTableSession(tableToken, signal),
    staleTime: SESSION_STALE_MS,
  });
  const sessionId = session.data?.sessionId;
  // Step 2: load the menu. "enabled" makes it wait until step 1 has finished.
  const menu = useQuery({
    queryKey: ['customer', 'menu', sessionId],
    queryFn: ({ signal }) => getMenu(sessionId!, signal),
    enabled: sessionId !== undefined,
  });

  const title = session.data?.restaurant.name ?? 'Menu';

  return (
    <ScreenLayout title={title} width="narrow">
      {session.isPending && <Spinner label="Checking your table" />}
      {session.isError && !session.data && (
        <Problem error={session.error} onRetry={() => void session.refetch()} />
      )}
      {session.data && (
        <>
          <RestaurantHeader session={session.data} />
          {menu.isPending && <Spinner label="Loading the menu" />}
          {menu.isError && !menu.data && (
            <Problem error={menu.error} onRetry={() => void menu.refetch()} />
          )}
          {menu.data && (
            <MenuBrowser menu={menu.data} currency={session.data.restaurant.currency} />
          )}
        </>
      )}
    </ScreenLayout>
  );
}
