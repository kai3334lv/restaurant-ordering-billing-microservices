# Day 15: order chime and sales report

The sales report finishes what the frontend can do for Phase 6. Where each phase stands is in
[phases.md](phases.md).

**Order chime**

- When an order goes through, the customer's phone plays three soft rising bell notes.
- It plays only once the order has arrived, so a failed order stays silent.
- The sound is made in the browser. There is no sound file, and it is not copied from any phone.
- A phone on silent may not play it.

**Sales tab**

- Money received and paid bills for the last seven days.
- The three best sellers for those days, and for each day.
- A bill counts on the day it is paid, less anything refunded. "Received today" on the Money tab
  now counts the same way.

The figures are sample data. "Sales: add earlier days" under Test controls fills the six days
before today. A real backend has to work the figures out from its own records.

165 unit tests and 69 browser tests pass, and the chime and report also worked in Chrome, Edge,
Brave and Firefox. The test version of Safari's engine has no sound, so the chime still needs to be
heard on a real iPhone.

<img src="screenshots/day-15/owner-sales.png" width="220" alt="Sales for the last seven days" />
