import { EmptyState, ScreenLayout } from '../../design-system';

export function CustomerScreen() {
  // The table token in the address must be checked by the backend before it is trusted or used.
  return (
    <ScreenLayout title="Menu" width="narrow">
      <EmptyState
        title="Ordering is not connected yet"
        description="We cannot check your table or load the menu. Please order with a member of staff."
      />
    </ScreenLayout>
  );
}
