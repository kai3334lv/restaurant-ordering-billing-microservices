// Owner dashboard, not built yet. The owner gets every admin right except preparation status.

import { EmptyState, ScreenLayout } from '../../design-system';

export function OwnerScreen() {
  return (
    <ScreenLayout title="Owner dashboard">
      <EmptyState
        title="Not connected yet"
        description="Orders, tables and reports will appear here once the backend exists."
      />
    </ScreenLayout>
  );
}
