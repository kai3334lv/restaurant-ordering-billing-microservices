# Day 4: following an order

- The order page shows each stage and updates by itself.
- The menu shows orders that are still on the way.
- An order can be cancelled until the kitchen accepts it.
- If live updates drop, the page checks every 15 seconds.

Cancel errors were hidden behind the pop-up, so they now show inside it.

`OrderPage.tsx`, `live.ts` and `CancelOrder.tsx`.

<img src="screenshots/day-4/customer-tracking.png" width="220" alt="Order tracking" />
<img src="screenshots/day-4/customer-cancel.png" width="220" alt="Cancel pop-up" />
