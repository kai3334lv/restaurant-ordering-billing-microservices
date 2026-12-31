# Day 28: checking the plan for the backend

- The backend will be built from `docs/customer-api-proposal.md`, so a test now runs every API call
  the frontend makes and looks for it there.
- It found three owner calls missing from the list (accept an order, the counter's UPI QR code, the
  sales report) and two error codes. All added.
- From now on, adding a call without writing it down fails the tests.

215 unit tests pass. Nothing on screen changed, so there are no new screenshots.
