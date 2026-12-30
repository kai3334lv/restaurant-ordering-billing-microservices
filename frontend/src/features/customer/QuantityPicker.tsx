// The − and + buttons for choosing how many.

import { Button } from '../../design-system';
import styles from './Order.module.css';

interface QuantityPickerProps {
  /** The dish, so that a screen reader can tell the buttons of two rows apart. */
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}

export function QuantityPicker({ label, value, max, onChange }: QuantityPickerProps) {
  return (
    <div className={styles.quantity} role="group" aria-label={`Quantity of ${label}`}>
      <Button
        variant="secondary"
        aria-label={`One fewer ${label}`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
      <output aria-live="polite">{value}</output>
      <Button
        variant="secondary"
        aria-label={`One more ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </div>
  );
}
