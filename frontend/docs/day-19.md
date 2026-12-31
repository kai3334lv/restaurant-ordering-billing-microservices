# Day 19: menu prices, no pairing codes, every order accepted

- Each dish on the menu now shows its price. "From" means a choice such as the portion can cost more.
- Where the owner is signed in, the kitchen and TV open with nothing to type, and stay set up. A
  device where nobody is signed in still asks for a code, once.
- Every order now waits on the dashboard. The owner or manager taps Accept, and only then does it
  reach the kitchen and TV. The kitchen still accepts it there with a cooking time.

So someone has to watch the dashboard: nothing is cooked until an order is accepted.

To try it on one screen, place an order and press "Owner: accept the waiting order" under Test
controls.

186 unit tests and 74 browser tests pass, with two skipped, and the sample journey also passed in
Chrome, Edge, Brave and Firefox.

<img src="screenshots/day-19/customer-menu.png" width="220" alt="Menu with prices" />
<img src="screenshots/day-19/owner-orders.png" width="220" alt="A new order to accept" />
