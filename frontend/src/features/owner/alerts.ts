// The dashboard rings when an order is waiting to be accepted, so that no table is left sitting.

import { useEffect, useRef, useState } from 'react';
import type { OwnerOrder } from '../../lib/api/schemas';
import { playOrderChime } from '../../shared/orderChime';
import { soundUnlocked, unlockSound } from '../../shared/sound';

const ring = () => playOrderChime(2);

/**
 * Rings for each order that starts waiting. What is already there when the dashboard opens is
 * silent: whoever opened it can see it. `on` is false until the browser has let us make sound.
 */
export function useWaitingAlert(waiting: OwnerOrder[] | undefined) {
  const [on, setOn] = useState(soundUnlocked);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const now = new Set(waiting.map((order) => order.id));
    const fresh = seen.current ? [...now].some((id) => !seen.current!.has(id)) : false;
    seen.current = now;
    if (on && fresh) ring();
  }, [waiting, on]);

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
