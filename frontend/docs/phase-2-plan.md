# Plan for the customer website

1. QR code entry, menu and search
2. Dish options, cart and checkout
3. Order tracking and cancelling
4. Bill, payment and receipt
5. Sign-in and the 5% discount (all five parts are built)

There is no backend, so the screens talk to a made-up one in `src/mocks`. It runs only in
development, always shows a "Sample data" banner and is left out of the real build. Orders and
payments change only when a test button is pressed. SMS, Google sign-in and payments are pretend.

Not in this plan: kitchen, owner and TV screens, a real backend, real payments, deployment and
ordering offline.
