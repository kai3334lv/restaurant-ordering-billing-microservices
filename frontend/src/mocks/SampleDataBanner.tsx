// The dark strip that warns that everything on screen is sample data.

import styles from './SampleDataBanner.module.css';

export function SampleDataBanner() {
  return (
    <aside className={styles.banner} aria-label="Development notice">
      Sample data: no real restaurant, orders or payments
    </aside>
  );
}
