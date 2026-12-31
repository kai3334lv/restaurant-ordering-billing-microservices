import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { ErrorState } from '../design-system';

/** Screens that are left running, often with nobody near enough to press "Try again". */
const UNATTENDED = ['/kitchen', '/display'];
const RETRY_MS = 30_000;

/**
 * Loads the page again, but only once the website answers. Reloading without it would leave the
 * browser's own error page, which never tries again.
 */
async function reloadWhenReachable() {
  try {
    const reply = await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' });
    if (reply.ok) window.location.reload();
  } catch {
    // Still out of reach. The next turn of the timer asks again.
  }
}

/** Shown when a screen fails to load or crashes, instead of a blank page. */
export function RouteError() {
  const { pathname } = useLocation();
  const unattended = UNATTENDED.includes(pathname.replace(/\/$/, ''));

  useEffect(() => {
    if (!unattended) return;
    const timer = window.setInterval(() => void reloadWhenReachable(), RETRY_MS);
    return () => window.clearInterval(timer);
  }, [unattended]);

  return (
    <main>
      <ErrorState
        description={`This screen could not be loaded.${unattended ? ' It will try again by itself.' : ''}`}
        onRetry={() => window.location.reload()}
      />
    </main>
  );
}
