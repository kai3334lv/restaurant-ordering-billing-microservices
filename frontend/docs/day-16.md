# Day 16: security review

Phase 7 started with a look at the frontend's security. Nothing was deployed. The full list is in
[security-review.md](security-review.md).

- The built app now carries a content security policy, so the browser refuses scripts and addresses
  it does not know.
- Every POST is sent as JSON.
- Signing in or pairing drops whatever the last person or screen had loaded.
- A build for the live site refuses a plain `http://` server address.

One thing to decide: a photo of a table's QR code is enough to order from anywhere, because payment
comes after the food.

Nothing looks different, so today's pictures match yesterday's.

177 unit tests and 70 browser tests pass, with one skipped, and the sample journey also passed in
Chrome, Edge, Brave and Firefox with the policy on.
