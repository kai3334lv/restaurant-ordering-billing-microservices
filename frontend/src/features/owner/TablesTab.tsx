// Tables, how busy they are, and their QR codes. A new table gets its code at once; a removed or
// replaced code stops working.

import { useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Button, Modal, TextField } from '../../design-system';
import { addTable, deleteTable, getTables, newTableCode, renameTable } from '../../lib/api/owner';
import type { Table } from '../../lib/api/schemas';
import { Confirm, Loaded, Quiet, useOwnerAction, useOwnerData, type Question } from './common';
import styles from './Owner.module.css';
import { PrintSheet } from './PrintSheet';
import { QrCode } from '../../shared/QrCode';
import { onThisComputerOnly, tableAddress } from './tableAddress';

const busyness: Record<Table['status'], string> = {
  FREE: 'Free',
  IN_USE: 'In use',
  NEEDS_ATTENTION: 'Needs attention',
};

function RenameTable({ table, onClose }: { table: Table; onClose: () => void }) {
  const [label, setLabel] = useState(table.label);
  const action = useOwnerAction();

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;
    action.mutate(() => renameTable(table.id, label.trim()), { onSettled: onClose });
  };

  return (
    <Modal open title={`Rename table ${table.label}`} onClose={onClose}>
      <form className={styles.form} onSubmit={save}>
        <TextField
          label="Table name"
          hint="Its QR code stays the same."
          value={label}
          maxLength={10}
          onChange={(event) => setLabel(event.target.value)}
        />
        <Button type="submit" loading={action.isPending}>
          Save name
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep it as it is
        </Button>
      </form>
    </Modal>
  );
}

export function TablesTab({ restaurant }: { restaurant: string }) {
  const query = useOwnerData('tables', getTables);
  const action = useOwnerAction();
  const [label, setLabel] = useState('');
  const [question, setQuestion] = useState<Question | null>(null);
  const [renaming, setRenaming] = useState<Table | null>(null);
  /** What was last sent to the printer: every table, one table's ID, or nothing yet. */
  const [printing, setPrinting] = useState<'all' | (string & {}) | null>(null);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;
    action.mutate(() => addTable(label.trim()), { onSuccess: () => setLabel('') });
  };

  const print = (which: string) => {
    // The cards have to be on the page before the print box opens.
    flushSync(() => setPrinting(which));
    window.print();
  };

  return (
    <Loaded query={query}>
      {({ tables }) => (
        <>
          <form className={styles.form} onSubmit={add}>
            <TextField
              label="New table name"
              hint="Such as T09 or Garden 2"
              value={label}
              maxLength={10}
              onChange={(event) => setLabel(event.target.value)}
            />
            <Button type="submit" loading={action.isPending}>
              Add table
            </Button>
          </form>

          {tables.length > 0 && (
            <Button variant="secondary" onClick={() => print('all')}>
              Print all QR codes
            </Button>
          )}
          {onThisComputerOnly() && (
            <p className={styles.muted} role="note">
              These codes only work on this computer, because the dashboard is open at localhost.
              Open it at the website&rsquo;s real address before printing.
            </p>
          )}

          <ul className={styles.list}>
            {tables.map((table) => (
              <li key={table.id} className={styles.item}>
                <QrCode
                  className={styles.code}
                  text={tableAddress(table)}
                  label={`QR code for table ${table.label}`}
                />
                <div className={styles.main}>
                  <p className={styles.name}>Table {table.label}</p>
                  <p
                    className={table.status === 'NEEDS_ATTENTION' ? styles.attention : styles.muted}
                  >
                    {busyness[table.status]}
                  </p>
                  <a className={styles.address} href={tableAddress(table)}>
                    {tableAddress(table)}
                  </a>
                </div>
                <div className={styles.actions}>
                  <Quiet label={`Rename table ${table.label}`} onClick={() => setRenaming(table)}>
                    Rename
                  </Quiet>
                  <Quiet
                    label={`New code for table ${table.label}`}
                    onClick={() =>
                      setQuestion({
                        title: `New QR code for table ${table.label}?`,
                        message: 'The printed one will stop working, so print the new one.',
                        answer: 'Make new code',
                        run: () => newTableCode(table.id),
                      })
                    }
                  >
                    New code
                  </Quiet>
                  <Quiet
                    label={`Print QR code for table ${table.label}`}
                    onClick={() => print(table.id)}
                  >
                    Print
                  </Quiet>
                  <Quiet
                    danger
                    label={`Remove table ${table.label}`}
                    onClick={() =>
                      setQuestion({
                        title: `Remove table ${table.label}?`,
                        message: 'Its QR code will stop working.',
                        answer: 'Remove table',
                        run: () => deleteTable(table.id),
                      })
                    }
                  >
                    Remove
                  </Quiet>
                </div>
              </li>
            ))}
          </ul>

          {printing && (
            <PrintSheet
              restaurant={restaurant}
              tables={tables.filter((table) => printing === 'all' || table.id === printing)}
            />
          )}
          {renaming && <RenameTable table={renaming} onClose={() => setRenaming(null)} />}
          <Confirm question={question} onClose={() => setQuestion(null)} />
        </>
      )}
    </Loaded>
  );
}
