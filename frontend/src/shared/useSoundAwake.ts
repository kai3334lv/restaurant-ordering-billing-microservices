// Tablets and phones can put sound to sleep while the screen is locked or another app is in front.

import { useEffect } from 'react';
import { unlockSound } from './sound';

/** While sound is on, the next tap anywhere wakes it again. */
export function useSoundAwake(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    window.addEventListener('pointerdown', unlockSound);
    return () => window.removeEventListener('pointerdown', unlockSound);
  }, [on]);
}
