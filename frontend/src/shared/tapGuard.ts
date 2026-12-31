// Ignores the second half of a double tap when the screen has moved under the finger.
import { useEffect } from 'react';

const WINDOW_MS = 500;
const REACH_PX = 30;

export function useTapGuard() {
  useEffect(() => {
    let last: { at: number; x: number; y: number; on: Element } | undefined;

    const guard = (event: MouseEvent) => {
      // Clicks made with the keyboard have no finger position.
      if (event.detail === 0 || (event.clientX === 0 && event.clientY === 0)) return;
      const on = (event.target as Element).closest('a, button, label, summary');
      if (
        last &&
        event.timeStamp - last.at < WINDOW_MS &&
        Math.hypot(event.clientX - last.x, event.clientY - last.y) < REACH_PX &&
        on !== last.on
      ) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      last = on?.hasAttribute('data-tap-guard')
        ? { at: event.timeStamp, x: event.clientX, y: event.clientY, on }
        : undefined;
    };

    // Captured on the document, so it runs before any button or link hears the tap.
    document.addEventListener('click', guard, true);
    return () => document.removeEventListener('click', guard, true);
  }, []);
}
