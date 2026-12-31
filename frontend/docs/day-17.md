# Day 17: staff confirm the first order

The security review showed that a photo of a table's QR code was enough to order from anywhere. Now
the first order of each visit waits for a member of staff.

- The customer sees "Waiting for our staff to confirm".
- The owner or manager sees it at the top of Orders with a Confirm button, and the Orders tab shows
  how many are waiting. Cancel turns it down.
- The kitchen and TV show nothing until it is confirmed.
- Later orders from the same phone go straight through until the bill is paid.

The dashboard makes no sound for a waiting order, so someone has to keep an eye on it.

To try it on one screen, place an order and press "Staff: confirm the waiting order" under Test
controls.

183 unit tests and 70 browser tests pass, with one skipped, and the sample journey also passed in
Chrome, Edge, Brave and Firefox.

<img src="screenshots/day-17/owner-orders.png" width="220" alt="An order waiting to be confirmed" />
