# Day 14: UPI QR code at the counter

More of Phase 5, billing. Where each phase stands is in [phases.md](phases.md).

- Unpaid bills on the owner's Money tab have a "Show UPI QR" button. It shows the amount and a
  large code to hold up.
- The customer's phone shows the same payment, so a table has one thing to pay, not two.
- If the table had chosen cash and changes its mind, the code takes the place of the cash payment.
- While a card payment is going through there is no button, so nobody pays twice.
- The code does not mean the money has arrived. The owner checks, then presses "Mark as paid".

The code is a sample that names nobody to pay, so no money can be sent with it.

I also fixed a test that failed now and then in Safari's engine. The test was leaving a page before
it had finished loading; the app was fine.

160 unit tests and 66 browser tests pass, and the code also showed correctly in Chrome, Edge,
Brave, Firefox and Safari's engine.

<img src="screenshots/day-14/owner-money.png" width="220" alt="Money tab with Show UPI QR" />
<img src="screenshots/day-14/owner-upi-qr.png" width="220" alt="QR code for one table's bill" />
