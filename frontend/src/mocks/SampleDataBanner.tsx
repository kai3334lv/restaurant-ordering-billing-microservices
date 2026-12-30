// The dark strip that warns that everything on screen is sample data, with the test buttons.

import { useState } from 'react';
import { testControls } from './mockStore';
import styles from './SampleDataBanner.module.css';

const buttons: [keyof typeof testControls, string, string][] = [
  ['raisePrices', 'Raise prices by ₹10', 'Prices raised.'],
  ['sellOutPaneerTikka', 'Sell out Paneer Tikka', 'Paneer Tikka is sold out.'],
  ['reset', 'Reset sample data', 'Sample data reset. Reload the page.'],
];

export function SampleDataBanner() {
  const [done, setDone] = useState('');

  return (
    <aside className={styles.banner} aria-label="Development notice">
      Sample data: no real restaurant, orders or payments
      {/* Screens are not told: they find out when they next ask, as with a real restaurant. */}
      <details className={styles.controls}>
        <summary>Test controls</summary>
        {buttons.map(([action, label, message]) => (
          <button
            key={action}
            type="button"
            onClick={() => {
              testControls[action]();
              setDone(message);
            }}
          >
            {label}
          </button>
        ))}
        <p role="status">{done}</p>
      </details>
    </aside>
  );
}
