# Day 30: two fixes from reading back over the new code

- Refunds: after a lost connection, trying one amount, then another, then the first again could pay
  the first one twice (sample data only). Each refund sent is now remembered while the pop-up is
  open, so it is repeated, not made again.
- A customer ordering when their restaurant is switched off is now told to ask a member of staff,
  instead of just that the order was not accepted.

229 unit tests and 89 browser tests pass, with three skipped. No new screenshots: the screens look
the same.
