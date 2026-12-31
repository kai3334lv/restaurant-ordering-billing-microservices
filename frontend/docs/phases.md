# Phases

The phases are the ones in the project plan (`docs/architecture-audit.md`). This is how far the
frontend has got in each. "Done" means the screens work on sample data: nothing is finished end to
end until there is a backend.

| Phase                | Frontend so far                                       | Still missing                                         |
| -------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| 0. Foundation        | Done                                                  |                                                       |
| 1. Tenancy, tables   | Tables, QR codes, staff sign-in, roles                | Real accounts and keeping restaurants apart (backend) |
| 2. Menu              | Done, without photos                                  |                                                       |
| 3. Ordering, kitchen | Done                                                  | Working across two devices (backend)                  |
| 4. TV                | Done, with pairing                                    | Working across two devices (backend)                  |
| 5. Billing           | Bills, paying, receipts and UPI QR codes, all pretend | A payment provider                                    |
| 6. Owner dashboard   | Orders, menu, money, sales, staff, settings           | Real figures (backend)                                |
| 7. Release           | Frontend security review                              | Real devices, deployment on AWS                       |
| 8. Self-healing      | Not started                                           |                                                       |

They were not built strictly in order: the owner dashboard came early.

The day notes and some older pages count differently. There, "Phase 2" means the customer website.

**Next, in order:** the rest of Phase 7, release. Most of it needs the backend. Without one, the
frontend can still be tried on real phones, a tablet and a TV. The
[security review](security-review.md) leaves one choice open, about copied table QR codes.
