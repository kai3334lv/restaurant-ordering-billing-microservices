# Day 20: welcome with your logo, one Accept

- Scanning a table's code now opens "Welcome to" with the restaurant's name, its logo, the table and
  the address.
- The owner adds or changes the logo under Settings. A large photo is shrunk first. The address was
  already there.
- The owner's Accept is now the only Accept. The order reaches the kitchen already accepted, with
  the usual cooking time (15 minutes, changed under Settings). The kitchen starts cooking, or
  cancels with a reason.
- The owner can now cancel until cooking starts, not just until accepting. A customer still cancels
  only before the order is accepted.

To try it on one screen, place an order and press "Owner: accept the waiting order" under Test
controls.

191 unit tests and 76 browser tests pass, with two skipped, and the sample journey also passed in
Chrome, Edge, Brave and Firefox.

<img src="screenshots/day-20/customer-menu.png" width="220" alt="Welcome page with the logo" />
<img src="screenshots/day-20/owner-settings.png" width="220" alt="Adding a logo" />
<img src="screenshots/day-20/kitchen.png" width="420" alt="Kitchen screen" />
