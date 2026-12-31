# Day 11: QR codes for the tables

This finishes the "tables and QR" part of Phase 1. Where each phase stands is in
[phases.md](phases.md).

- Every table has its own QR code on the owner's Tables tab.
- A new table gets one at once. A removed table's code stops working, and using the same name again
  makes a new one.
- Print all of them, or just one. Four cards fit on an A4 page.
- The code is made in the browser, so no QR website is involved.

On sample data, a table added on one device only exists on that device until there is a backend.

147 unit tests and 58 browser tests pass.

<img src="screenshots/day-11/owner-tables.png" width="220" alt="Tables with their QR codes" />
<img src="screenshots/day-11/owner-qr-print.png" width="360" alt="Cards as printed" />
