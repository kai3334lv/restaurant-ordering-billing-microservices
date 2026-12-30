import { EmptyState, ScreenLayout } from '../../design-system';

export function KitchenScreen() {
  return (
    <ScreenLayout title="Kitchen">
      <EmptyState
        title="Not connected yet"
        description="Orders will appear here once the order service exists."
      />
    </ScreenLayout>
  );
}
