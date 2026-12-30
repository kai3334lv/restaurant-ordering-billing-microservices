// Dining-area TV. Only a placeholder for now.

import { EmptyState, ScreenLayout } from '../../design-system';

export function TvScreen() {
  return (
    <ScreenLayout title="Order status" width="full" theme="tv">
      <EmptyState
        title="Not connected yet"
        description="Live order status will appear here once the order service exists."
      />
    </ScreenLayout>
  );
}
