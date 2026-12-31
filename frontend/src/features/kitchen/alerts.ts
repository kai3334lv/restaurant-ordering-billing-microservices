// The kitchen's sounds.

import { useEffect, useRef } from 'react';
import type { KitchenOrder } from '../../lib/api/schemas';
import { playNotes } from '../../shared/sound';

/** A rising pair of notes for a new order, three quick high ones for "Hurry Up". */
function play(kind: 'order' | 'hurry'): void {
  const notes = kind === 'order' ? [660, 880] : [1040, 1040, 1040];
  playNotes(
    notes.map((frequency, index) => ({ frequency, at: index * 0.22, length: 0.2, volume: 0.4 })),
  );
}

/** Sounds for what was not there last time. The first list loaded is silent. */
export function useChimes(orders: KitchenOrder[] | undefined, on: boolean): void {
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!orders) return;
    const now = new Set<string>();
    for (const order of orders) {
      if (order.status === 'ACCEPTED') now.add(`order ${order.id}`);
      if (order.hurriedAt) now.add(`hurry ${order.id} ${order.hurriedAt}`);
    }
    const fresh = seen.current ? [...now].filter((key) => !seen.current!.has(key)) : [];
    seen.current = now;
    if (!on || fresh.length === 0) return;
    play(fresh.some((key) => key.startsWith('hurry')) ? 'hurry' : 'order');
  }, [orders, on]);
}
