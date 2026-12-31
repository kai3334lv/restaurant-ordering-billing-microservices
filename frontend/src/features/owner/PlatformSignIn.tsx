// The platform administrator has opened a restaurant's screen, which is not theirs to see.

import { Button, ButtonLink, EmptyState } from '../../design-system';
import { useSignOut } from '../../shared/staffSession';

export function PlatformSignIn() {
  const signOut = useSignOut();

  return (
    <>
      <EmptyState
        title="This sign-in runs the platform, not a restaurant"
        action={<ButtonLink to="/admin">Go to platform admin</ButtonLink>}
      />
      <Button variant="secondary" onClick={() => signOut.mutate()}>
        Sign out
      </Button>
    </>
  );
}
