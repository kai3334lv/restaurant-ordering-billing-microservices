# Day 8: sign-in discount and a simpler menu

- Signing in is optional. The menu says "5% discount if signed in".
- The first time, the phone number and a Google account are both checked. After that the customer
  stays signed in.
- 5% comes off the first three orders, even on one day. A Google account that has used them never
  gets them again, and a number can move to another account after a year.
- Took the dish photos off. A dish now shows its name and the veg or non-veg symbol, and the price
  appears when it is opened.

The text message and Google sign-in are pretend: there is no backend or Google setup yet.

128 unit tests and 49 browser tests pass. This finishes the customer website on sample data.

Next: the kitchen screen.

<img src="screenshots/day-8/customer-menu.png" width="200" alt="Menu with names only" />
<img src="screenshots/day-8/customer-sign-in.png" width="200" alt="Signing in" />
<img src="screenshots/day-8/customer-signed-in.png" width="200" alt="Signed in" />
