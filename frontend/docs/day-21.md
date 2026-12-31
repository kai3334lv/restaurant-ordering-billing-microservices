# Day 21: an app for the owner's phone

Part of Phase 6 (owner dashboard, live orders).

- `/phone` is a small app of its own that installs on the owner's phone, with a bell icon.
- It shows the orders waiting to be accepted and the ones already going, and updates by itself.
- It is read only. Accepting stays on the restaurant's dashboard, which has not changed.
- It can ring, and show a notification with the table and order number for each new order.

What it cannot do yet: show orders while the owner is away, or notify when it is closed. Both need
the backend, hosted on a secure address. What it has to send is written in the API proposal.

199 unit tests and 82 browser tests pass, with three skipped. Chrome, Edge and Brave accept it as
installable, and the sample journey passed in those, Firefox and Safari's engine. Not yet tried on
a real phone.

<img src="screenshots/day-21/phone-app.png" width="220" alt="The owner's phone app" />
