import { ErrorState } from '../design-system';

/** Shown when a screen fails to load or crashes, instead of a blank page. */
export function RouteError() {
  return (
    <main>
      <ErrorState
        description="This screen could not be loaded."
        onRetry={() => window.location.reload()}
      />
    </main>
  );
}
