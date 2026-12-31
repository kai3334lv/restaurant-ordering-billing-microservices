// Rings, and on the phone app also notifies, when an order is waiting to be accepted, so that no
// table is left sitting.

import { useEffect, useRef, useState } from 'react';
import type { OwnerOrder } from '../../lib/api/schemas';
import { playOrderChime } from '../../shared/orderChime';
import { soundUnlocked, unlockSound } from '../../shared/sound';
import { showOrderAlert } from './notifications';

const ring = () => playOrderChime(2);

/**
 * Rings for each order that starts waiting. What is already there when the screen opens is
 * silent: whoever opened it can see it. `on` is false until the browser has let us make sound.
 * With `notify`, each new order gets a notification too.
 */
export function useWaitingAlert(waiting: OwnerOrder[] | undefined, notify = false) {
  const [on, setOn] = useState(soundUnlocked);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const before = seen.current;
    const fresh = before ? waiting.filter((order) => !before.has(order.id)) : [];
    seen.current = new Set(waiting.map((order) => order.id));
    if (fresh.length === 0) return;
    if (on) ring();
    // A phone that cannot show it still has the list and the ring.
    if (notify) fresh.forEach((order) => void showOrderAlert(order).catch(() => {}));
  }, [waiting, on, notify]);

  // Phones can put sound to sleep while the screen is locked; the next tap wakes it.
  useEffect(() => {
    if (!on) return;
    window.addEventListener('pointerdown', unlockSound);
    return () => window.removeEventListener('pointerdown', unlockSound);
  }, [on]);

  /** Turning it on rings at once, so that the person knows what to listen for. */
  const toggle = () => {
    if (!on) {
      unlockSound();
      ring();
    }
    setOn(!on);
  };

  return { on, toggle };
}
