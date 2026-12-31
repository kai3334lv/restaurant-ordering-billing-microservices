# Phases

The phases are the ones in the project plan (`docs/architecture-audit.md`). This is how far the
frontend has got in each. "Done" means the screens work on sample data: nothing is finished end to
end until there is a backend.

| Phase                | Frontend so far                        | Still missing                                         |
| -------------------- | -------------------------------------- | ----------------------------------------------------- |
| 0. Foundation        | Done                                   |                                                       |
| 1. Tenancy, tables   | Tables, QR codes, staff sign-in, roles | Real accounts and keeping restaurants apart (backend) |
| 2. Menu              | Done, without photos                   |                                                       |
| 3. Ordering, kitchen | Done                                   | Working across two devices (backend)                  |
| 4. TV                | Done, with pairing                     | Working across two devices (backend)                  |
| 5. Billing           | Bills, paying and receipts, pretend    | A payment provider, real UPI QR                       |
| 6. Owner dashboard   | Orders, menu, money, staff, settings   | Reports beyond today's money                          |
| 7. Release           | Not started                            | Security review, deployment on AWS                    |
| 8. Self-healing      | Not started                            |                                                       |

They were not built strictly in order: the owner dashboard came early.

The day notes and some older pages count differently. There, "Phase 2" means the customer website.

**Next, in order:** Phase 5, billing. The part the frontend can do is showing a UPI QR code on the
bill, pretend until there is a payment provider.
