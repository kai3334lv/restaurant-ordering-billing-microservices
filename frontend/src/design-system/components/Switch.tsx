// A switch like the ones in phone settings: tap it, or swipe it left or right.

import { useRef } from 'react';
import styles from './Switch.module.css';

const SWIPE_PX = 16;

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Read out by screen readers: what being switched on means. */
  label: string;
  /** Words shown to the left and right of the switch. */
  offText?: string;
  onText?: string;
  /** Green and red for veg and non-veg; otherwise grey and green. */
  tone?: 'diet' | 'onOff';
}

export function Switch({ checked, onChange, label, offText, onText, tone = 'onOff' }: SwitchProps) {
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`${styles.switch} ${styles[tone]}`}
      onPointerDown={(event) => {
        startX.current = event.clientX;
        swiped.current = false;
        // Follows a mouse that leaves the switch mid-swipe. Fingers are followed anyway.
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // The pointer has already gone, or there is no capture: the swipe works without it.
        }
      }}
      onPointerUp={(event) => {
        if (startX.current === null) return;
        const moved = event.clientX - startX.current;
        startX.current = null;
        if (Math.abs(moved) < SWIPE_PX) return;
        swiped.current = true;
        if (moved > 0 !== checked) onChange(moved > 0);
      }}
      onPointerCancel={() => (startX.current = null)}
      onKeyDown={() => (swiped.current = false)}
      // A swipe has already done its job, so the click that may follow it is ignored.
      onClick={() => {
        if (swiped.current) swiped.current = false;
        else onChange(!checked);
      }}
    >
      {offText && <span className={checked ? undefined : styles.chosen}>{offText}</span>}
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
      {onText && <span className={checked ? styles.chosen : undefined}>{onText}</span>}
    </button>
  );
}
