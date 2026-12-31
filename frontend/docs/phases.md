# Phases

The phases are the ones in the project plan (`docs/architecture-audit.md`). This is how far the
frontend has got in each. "Done" means the screens work on sample data: nothing is finished end to
end until there is a backend.

| Phase                | Frontend so far                                        | Still missing                                         |
| -------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| 0. Foundation        | Done, with checks on GitHub after every push           |                                                       |
| 1. Tenancy, tables   | Tables, QR codes, sign-in, roles, platform admin       | Real accounts and keeping restaurants apart (backend) |
| 2. Menu              | Done, without photos                                   |                                                       |
| 3. Ordering, kitchen | Done                                                   | Working across two devices (backend)                  |
| 4. TV                | Done, with pairing                                     | Working across two devices (backend)                  |
| 5. Billing           | Bills, paying, receipts and UPI QR codes, all pretend  | A payment provider                                    |
| 6. Owner dashboard   | Orders, menu, money, sales, staff, settings, phone app | Real figures, alerts to a closed app (backend)        |
| 7. Release           | Security review, offline warning, busy-day check       | Real devices, deployment on AWS                       |
| 8. Self-healing      | Not started                                            |                                                       |

They were not built strictly in order: the owner dashboard came early.

The day notes and some older pages count differently. There, "Phase 2" means the customer website.

**Now: Phase 7, release.** Deployment on AWS waits for a go-ahead, and a working release needs the
backend.

## Next steps (noted after Day 33)

1. Try the iPhone part of the [device checklist](device-test.md) and note what goes wrong.
2. Fix what that finds.
3. Fix a rare double order, seen in the code and not yet reproduced: order A gets no reply, the cart
   is changed to B, that gets no reply either, and going back to A sends it as a new order.
4. Try the tablet and TV parts of the checklist, if those devices are to hand.
5. Find out who will build the backend, and give them the
   [API proposal](customer-api-proposal.md).

Not started, and each needs a go-ahead: choosing between two restaurants for one person, deployment
on AWS, and Phase 8.
