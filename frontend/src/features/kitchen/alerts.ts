// The sounds, and keeping the kitchen's screen from going dark.

import { useEffect, useRef } from 'react';
import type { KitchenOrder } from '../../lib/api/schemas';

let audio: AudioContext | undefined;

/** Browsers only allow sound after a tap, so this has to be called from one. */
export function unlockSound(): void {
  if (typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  void audio.resume();
}

/** A rising pair of notes for a new order, three quick high ones for "Hurry Up". */
function play(kind: 'order' | 'hurry'): void {
  if (!audio) return;
  const notes = kind === 'order' ? [660, 880] : [1040, 1040, 1040];
  notes.forEach((frequency, index) => {
    const start = audio!.currentTime + index * 0.22;
    const tone = audio!.createOscillator();
    const volume = audio!.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.4, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(audio!.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  });
}

/** Sounds for what was not there last time. The first list loaded is silent. */
export function useChimes(orders: KitchenOrder[] | undefined, on: boolean): void {
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!orders) return;
    const now = new Set<string>();
    for (const order of orders) {
      if (order.status === 'PLACED') now.add(`order ${order.id}`);
      if (order.hurriedAt) now.add(`hurry ${order.id} ${order.hurriedAt}`);
    }
    const fresh = seen.current ? [...now].filter((key) => !seen.current!.has(key)) : [];
    seen.current = now;
    if (!on || fresh.length === 0) return;
    play(fresh.some((key) => key.startsWith('hurry')) ? 'hurry' : 'order');
  }, [orders, on]);
}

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
