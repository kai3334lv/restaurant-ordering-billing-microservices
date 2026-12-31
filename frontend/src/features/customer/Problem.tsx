// What to show when something could not be loaded.

import { EmptyState, ErrorState } from '../../design-system';
import { ApiError, errorCode, userMessage } from '../../lib/api';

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
  RESTAURANT_UNAVAILABLE: {
    title: 'Ordering is not available here',
    description: 'Please order with a member of staff.',
  },
  SESSION_EXPIRED: {
    title: 'Please scan the QR code again',
    description: 'Your visit has timed out.',
  },
};

export function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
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
