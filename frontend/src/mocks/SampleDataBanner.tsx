// The dark strip that warns that everything on screen is sample data, with the test buttons.

import { useState, useSyncExternalStore } from 'react';
import { onCodeChange, sentCode } from './mockAuth';
import { announceMenuChange, testControls } from './mockControls';
import styles from './SampleDataBanner.module.css';

/** A menu change is made and then announced to the screens, as a real restaurant's would be. */
const changeMenu = (change: () => string) => () => {
  const message = change();
  announceMenuChange();
  return message;
};

const buttons: [string, () => string][] = [
  ['Customer: order a dish', testControls.tableOrders],
  ['Owner: accept the waiting order', testControls.ownerAccepts],
  ['Kitchen: move latest order on', testControls.kitchenMovesOn],
  ['Kitchen: cancel latest order', testControls.kitchenCancels],
  ['Payment: confirm it', testControls.confirmPayment],
  ['Payment: make it fail', testControls.failPayment],
  ['Staff: refund last paid bill', testControls.refundLastPaidBill],
  ['Raise prices by ₹10', changeMenu(testControls.raisePrices)],
  ['Sell out Paneer Tikka', changeMenu(testControls.sellOutPaneerTikka)],
  ['Sign-in: let a year pass', testControls.aYearPasses],
  ['Staff: skip sign-in and pairing', testControls.signInEverywhere],
  ['Sales: add earlier days', testControls.addPastSales],
  ['Reset sample data', testControls.reset],
];

export function SampleDataBanner() {
  const [done, setDone] = useState('');
  const code = useSyncExternalStore(onCodeChange, sentCode);

  return (
    <aside className={styles.banner} aria-label="Development notice">
      Sample data: no real restaurant, orders or payments.
      <p role="status">{code && `Pretend text message: your code is ${code}.`}</p>
      <details className={styles.controls}>
        <summary>Test controls</summary>
        {buttons.map(([label, run]) => (
          <button key={label} type="button" onClick={() => setDone(run())}>
            {label}
          </button>
        ))}
        <p role="status">{done}</p>
      </details>
    </aside>
  );
}
