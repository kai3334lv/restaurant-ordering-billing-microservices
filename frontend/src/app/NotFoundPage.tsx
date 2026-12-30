// Shown for any web address the app does not know.

import { Link } from 'react-router';
import { EmptyState, ScreenLayout } from '../design-system';

export function NotFoundPage() {
  return (
    <ScreenLayout title="Page not found" width="narrow">
      <EmptyState
        title="We could not find that page"
        description="Check the address, or scan the QR code on your table again."
        action={<Link to="/">Go to the start page</Link>}
      />
    </ScreenLayout>
  );
}
