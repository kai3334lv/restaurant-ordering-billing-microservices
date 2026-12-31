// Says when the device has lost the internet, on every screen: a kitchen or TV left showing old
// orders without a word would mislead.

import { useSyncExternalStore } from 'react';
import styles from './ConnectionNotice.module.css';

function subscribe(changed: () => void) {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
}

export function ConnectionNotice() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);

  // Only there while offline, so it never stands beside a screen's own messages.
  if (online) return null;
  return (
    <p className={styles.offline} role="alert">
      <span aria-hidden="true">⚠ </span>
      No internet connection. What you see may be out of date.
    </p>
  );
}
