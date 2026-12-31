// The cards that come out of the printer, one for each table. Never seen on the screen itself.

import { useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Table } from '../../lib/api/schemas';
import styles from './PrintSheet.module.css';
import { QrCode } from '../../shared/QrCode';
import { tableAddress } from './tableAddress';

export function PrintSheet({ restaurant, tables }: { restaurant: string; tables: Table[] }) {
  // While the cards are there, printing leaves out everything else.
  useLayoutEffect(() => {
    document.body.classList.add('printing-codes');
    return () => document.body.classList.remove('printing-codes');
  }, []);

  return createPortal(
    <div className={styles.sheet}>
      {tables.map((table) => (
        <section key={table.id} className={styles.card}>
          <p className={styles.restaurant}>{restaurant}</p>
          <QrCode
            className={styles.code}
            text={tableAddress(table)}
            label={`Printed QR code for table ${table.label}`}
          />
          <p className={styles.table}>Table {table.label}</p>
          <p>Scan to see the menu and order</p>
        </section>
      ))}
    </div>,
    document.body,
  );
}
