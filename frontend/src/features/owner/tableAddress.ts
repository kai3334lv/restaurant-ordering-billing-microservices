// The address inside a table's QR code: this website, then the table's secret code.

import type { Table } from '../../lib/api/schemas';

export const tableAddress = (table: Table) =>
  `${window.location.origin}/t/${encodeURIComponent(table.token)}`;

/** True when the address only works on the computer showing it, so printing would be wasted. */
export const onThisComputerOnly = () =>
  ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
