// For screens that are left on all day: the kitchen and the TV.

import { useEffect } from 'react';

/** Asks the browser not to dim the screen. Older browsers simply carry on as usual. */
export function useScreenAwake(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;
    const hold = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (left) void next.release();
        else lock = next;
      } catch {
        // Not supported, or refused on low battery.
      }
    };
    void hold();
    // The browser lets go whenever the page is hidden.
    document.addEventListener('visibilitychange', hold);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}
