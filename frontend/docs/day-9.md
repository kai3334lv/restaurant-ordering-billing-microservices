# Day 9: the kitchen screen

- Orders show up by themselves in three columns: new, cooking and ready. No prices.
- The kitchen accepts with a ready time or rejects with a reason, and the customer sees it happen.
- A wrong tap can be undone. "Hurry Up" from the owner stays until the kitchen has seen it.
- Dishes can be marked sold out.
- The pretend SMS code is no longer the same every time: 20 sample codes are used in turn.

There is still no backend, so the kitchen and the customer have to be in the same browser.

138 unit tests and 55 browser tests pass.

Next: the TV screen.

<img src="screenshots/day-9/kitchen.png" width="600" alt="Kitchen screen with new, cooking and ready orders" />

<img src="screenshots/day-9/kitchen-phone.png" width="200" alt="Kitchen on a phone" />
<img src="screenshots/day-9/kitchen-sold-out.png" width="200" alt="Marking a dish sold out" />
<img src="screenshots/day-9/customer-sms-code.png" width="200" alt="Pretend text message with the code" />
