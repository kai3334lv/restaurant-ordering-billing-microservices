// The kitchen's sounds.

import { useEffect, useRef } from 'react';
import type { KitchenOrder } from '../../lib/api/schemas';
import { playNotes } from '../../shared/sound';
import { useSoundAwake } from '../../shared/useSoundAwake';

/** A rising pair of notes for a new order, three quick high ones for "Hurry Up". */
function play(kind: 'order' | 'hurry'): void {
  const notes = kind === 'order' ? [660, 880] : [1040, 1040, 1040];
  playNotes(
    notes.map((frequency, index) => ({ frequency, at: index * 0.22, length: 0.2, volume: 0.4 })),
  );
}

/** Sounds for what the screen has not heard of before. The first list loaded is silent. */
export function useChimes(orders: KitchenOrder[] | undefined, on: boolean): void {
  // It only grows, so that an order put back with "Undo" is not taken for a new one.
  const heard = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!orders) return;
    const first = heard.current === null;
    const known = (heard.current ??= new Set());
    let arrived = false;
    let hurried = false;
    for (const { id, status, hurriedAt } of orders) {
      if (status === 'ACCEPTED' && !known.has(`order ${id}`)) arrived = true;
      known.add(`order ${id}`);
      if (!hurriedAt) continue;
      const hurry = `hurry ${id} ${hurriedAt}`;
      if (!known.has(hurry)) hurried = true;
      known.add(hurry);
    }
    if (first || !on) return;
    if (hurried) play('hurry');
    else if (arrived) play('order');
  }, [orders, on]);

  useSoundAwake(on);
}
