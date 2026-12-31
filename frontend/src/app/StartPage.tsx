// The page at "/". While developing it also lists links to every screen.

import { Link } from 'react-router';
import { Card, EmptyState, ScreenLayout } from '../design-system';

const developerLinks = [
  ['/t/example', 'Customer'],
  ['/kitchen', 'Kitchen'],
  ['/owner', 'Owner'],
  ['/phone', 'Owner phone app'],
  ['/display', 'TV display'],
  ['/admin', 'Platform admin'],
  ['/dev/components', 'Component preview'],
] as const;

export function StartPage() {
  return (
    <ScreenLayout title="Restaurant ordering" width="narrow">
      <EmptyState title="Scan the QR code on your table" />
      {import.meta.env.DEV && (
        <Card>
          <h2>Development links</h2>
          <ul>
            {developerLinks.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </ScreenLayout>
  );
}
