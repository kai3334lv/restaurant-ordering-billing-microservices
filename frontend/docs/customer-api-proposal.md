# API the frontend needs (proposal)

Nobody has agreed this yet. The exact fields are in `src/lib/api/schemas.ts`, so change both
together.

## Basics

- Everything is under `/api/v1` and uses JSON.
- Money is a whole number of paise. Times are ISO 8601, UTC.
- The backend works out every price.
- Errors look like `{ "error": { "code": "PRICE_CHANGED", "message": "", "details": {} } }`. The
  phone shows its own words for each code.
- Placing an order, starting a payment and refunding send an `Idempotency-Key` header, so a retry
  does not do it a second time. Keep keys for 24 hours.

## Table session

The QR code opens `/t/{tableToken}`. The backend swaps the token for a session and sets an
`HttpOnly`, `Secure`, `SameSite=Lax` cookie. Restaurant and table come from the session, never from
the request. The same phone at the same table gets the same session. After it expires there are no
new orders, but old orders and bills can be read for 24 hours.

## Calls

`{s}` means `/public/table-sessions/{sessionId}`.

| Call                                   | What it does           |
| -------------------------------------- | ---------------------- |
| `POST /public/table-sessions`          | Check the QR, start    |
| `GET {s}/menu`                         | The whole menu         |
| `POST {s}/quote`                       | Price the cart         |
| `POST {s}/orders`                      | Place an order         |
| `GET {s}/orders`                       | This customer's orders |
| `GET {s}/orders/{orderId}`             | One order              |
| `POST {s}/orders/{orderId}/cancel`     | Cancel before accepted |
| `GET {s}/events`                       | Live updates           |
| `GET {s}/bills`                        | Bills                  |
| `GET {s}/bills/{billId}`               | Bill and receipt       |
| `POST {s}/bills/{billId}/payments`     | Start a payment        |
| `POST {s}/payments/{paymentId}/cancel` | Stop a payment         |
| `POST /public/auth/otp`                | Send an SMS code       |
| `POST /public/auth/otp/verify`         | Check the code         |
| `POST /public/auth/google`             | Check Google sign-in   |
| `GET /public/auth/me`                  | Who is signed in       |
| `POST /public/auth/logout`             | Sign out               |
| `GET {s}/reward`                       | Discounts left         |

Lines in a quote or order come back in the same order as the items sent.

Error codes: `VALIDATION_FAILED`, `SESSION_EXPIRED`, `TABLE_CODE_INVALID`, `NOT_FOUND`,
`TABLE_UNAVAILABLE`, `RESTAURANT_CLOSED`, `PRICE_CHANGED` (sends the new quote), `AMOUNT_CHANGED`,
`ITEM_UNAVAILABLE` (sends the ids), `INVALID_OPTIONS`, `VERSION_CONFLICT`,
`ORDER_NOT_CANCELLABLE`, `PAYMENT_ALREADY_PENDING`, `BILL_ALREADY_PAID`, `SIGN_IN_FAILED`,
`IDENTITY_IN_USE`, `OTP_EXPIRED`, `OTP_INVALID`, `IDEMPOTENCY_KEY_REUSED`, `RATE_LIMITED`,
`INTERNAL`.

## Accepting orders

Every order arrives on the owner dashboard first, as `PLACED`. The owner or a manager accepts it,
and that is the only accept there is.

- Accepting makes it `ACCEPTED` and sets `estimatedReadyAt` to now plus the restaurant's
  `cookingMinutes`. The kitchen can change that time.
- Until then the kitchen and TV calls leave the order out and refuse changes to it.
- Turning it down is the usual cancel, so there is no "rejected" status.

## Live updates

A Server-Sent Events stream that only says what changed. The phone then loads it again.

```
data: {"type":"order.updated","orderId":"order-1","version":2}
data: {"type":"bill.updated","billId":"bill-1","version":3}
data: {"type":"menu.updated"}
```

Send a heartbeat every 20 seconds. If the stream is down the phone checks every 15 seconds.

## Bills and payments

- One open bill per session, and new orders join it. Starting a payment freezes it.
- Only one payment can be waiting. A failed, expired or stopped one can be tried again.
- For UPI, `nextStep.uri` is the payment company's `upi://pay` link, with the exact amount and a
  reference. The page shows it as a button and a QR code; it never writes or changes the link.
- A payment succeeds only when the payment company confirms it, or staff record cash or card.
  Coming back from a UPI app proves nothing.
- Money that arrives for a stopped payment is flagged for refund.
- Cancelling an unpaid order takes it off the bill. It is refused while a payment is waiting.
- Cancelling a paid order (before acceptance) flags a refund for staff.

## Sign-in and discount

The confirmed rules are in [frontend-architecture.md](frontend-architecture.md). These details are
suggestions that still need a yes:

- Phone and Google can be verified in either order. Until both are done the customer is a guest.
- A returning customer who is not recognised can verify either one. Once a phone link is a year
  old, the SMS code alone is not enough (`NEEDS_GOOGLE`).
- The year is counted from the day the number was linked to its current Google account. The number
  stays locked for that year even if the Google account moves to another number.
- The account that loses a number keeps its history, and needs a new number for its next discount.
- A number or Google account belongs to one customer at a time.
- The 5% is on the food, before charges and tax (check with an accountant).
- An unpaid discounted order holds one of the three. It counts when paid. If the order is cancelled
  or refunded in full, the next order gets the discount.
- The percentage and number of uses come from the backend. No reward means no offer on screen.
- Identify a Google account by the ID token's `sub`, and verify the token on the server.
- Decide what happens when someone asks for their data to be deleted (get legal advice). The owner
  does not see phone numbers or emails.

## Staff sign-in and screens

Proposed too. People sign in; kitchen screens and TVs are paired. Both are kept in httpOnly,
secure cookies, never in the page.

| Call                         | What it does                             |
| ---------------------------- | ---------------------------------------- |
| `GET /staff/me`              | `role` (`OWNER`, `MANAGER`) and `email`  |
| `POST /staff/login`          | `email` and `password`                   |
| `POST /staff/logout`         | Sign out                                 |
| `GET /devices/me?kind=`      | This screen: `id`, `kind`, `name`        |
| `POST /devices/pair`         | `kind` (`KITCHEN`, `DISPLAY`) and `code` |
| `POST /owner/pairing-codes`  | `kind`; answers with `code`, `expiresAt` |
| `GET /owner/devices`         | Paired screens, with `pairedAt`          |
| `POST /owner/devices`        | `kind`; pairs the device that is calling |
| `DELETE /owner/devices/{id}` | Remove a screen                          |

- Not signed in or not paired is `401` (`UNAUTHENTICATED`). Signed in but not allowed to do this
  is `403` (`FORBIDDEN`).
- Error codes: `INVALID_LOGIN`, `PAIRING_CODE_INVALID`, `TOO_MANY_ATTEMPTS` (status 429).
- A pairing code is six random digits, works once, for one kind of screen, for ten minutes.
- `POST /owner/devices` is for a device where the owner is signed in: it sets the same device cookie
  as pairing does, and does nothing new if the device is already paired. A manager is refused.
- Store passwords hashed (Argon2id) and limit tries on both passwords and codes.
- A manager is refused refunds, staff, settings changes and screens.

## Owner dashboard

Proposed too. Every call needs a signed-in owner or manager and answers only for their own
restaurant.

| Call                               | What it does                             |
| ---------------------------------- | ---------------------------------------- |
| `GET /owner/orders`                | All orders, newest first                 |
| `POST /owner/orders/{id}/accept`   | Accept it, which sends it to the kitchen |
| `POST /owner/orders/{id}/hurry`    | Tell the kitchen the table is waiting    |
| `POST /owner/orders/{id}/cancel`   | Cancel before cooking starts             |
| `GET /owner/bills`                 | All bills, newest first, with the table  |
| `POST /owner/bills/{id}/collect`   | Staff received the money                 |
| `POST /owner/bills/{id}/refund`    | Refund all or part of a paid bill        |
| `POST /owner/bills/{id}/upi`       | Start a UPI payment at the counter       |
| `GET /owner/reports/sales`         | The last seven days of sales             |
| `GET /owner/menu`                  | All dishes, with `onToday`               |
| `POST /owner/categories`           | Add a category                           |
| `POST /owner/dishes`               | Add a dish                               |
| `PUT`, `DELETE /owner/dishes/{id}` | Change or remove a dish                  |
| `PUT /owner/dishes/{id}/today`     | Put on or take off today's menu          |
| `GET`, `POST /owner/tables`        | List or add tables                       |
| `PATCH /owner/tables/{id}`         | Rename a table; its QR code stays        |
| `POST /owner/tables/{id}/qr`       | New QR code; the old one stops working   |
| `DELETE /owner/tables/{id}`        | Remove a table with nothing owing        |
| `GET`, `PUT /owner/settings`       | Restaurant details, taking orders        |
| `GET`, `POST /owner/staff`         | List or add staff                        |
| `DELETE /owner/staff/{id}`         | Remove a staff member                    |

- To agree with the backend: the orders and bills lists only grow. How far back should they go?
  Every bill still owed, or with a refund asked for, has to be in the list however old it is.
- Accepting is the only owner call that moves an order on. Only the kitchen says how far it has got.
- Settings also hold `logoUrl` (or null) and `cookingMinutes` (1 to 180). The table session sends
  `logoUrl` to customers, who see it in the welcome.
- A newly chosen logo is sent as a `data:image/png` address, at most 256 pixels a side. The backend
  must not trust that: check that it really is a PNG, limit its size, draw it again, store it and
  answer with an `https` address.
- `POST /owner/orders/{id}/accept` is sent `expectedVersion`. An owner or manager may call it. See
  "Accepting orders".
- `GET /owner/reports/sales` covers the last seven days, newest first, including empty ones: for
  each `date`, `received`, `bills` and the three top `dishes` (`name`, `quantity`), and the same
  totals for all seven. A bill counts on the day it was paid, in the restaurant's time zone, less
  refunds; one refunded in full does not count. A manager may see it.
- `POST /owner/bills/{id}/upi` starts a UPI payment at the counter; its link arrives with the bill
  and is drawn as a QR code. A UPI payment already waiting is kept, a waiting cash one is
  cancelled, and a waiting card one refuses it (`CARD_PAYMENT_PENDING`). A manager may do this.
- Each table in the list has a `status`: `FREE`, `IN_USE` (an order in progress or a bill not paid)
  or `NEEDS_ATTENTION` (food served and not paid for, or a Hurry Up the kitchen has not seen).
- Renaming a table leaves the name on its past orders and bills.
- To agree with the backend: after a new QR code, what happens to people already ordering at the
  table? The sample lets them carry on.
- The dashboard draws each QR code from the table's `token`. It must be long and random, and a
  removed table's token must never be used again.
- "Today" ends at midnight in the restaurant's time zone.
- A dish removed from the menu stays on old orders and bills.
- `POST /owner/bills/{id}/refund` is sent `amount` (paise), `reason` (up to 100 characters) and the
  bill's `expectedVersion`, with an `Idempotency-Key`, so money is never returned twice. The amount
  cannot be more than what is left. While a refund is asked for, it must be exactly that amount
  (otherwise `AMOUNT_CHANGED`). The backend records who gave it.
- The `reason` of each refund goes to the owner and manager, never to the customer.
- Extra error codes: `NOTHING_TO_REFUND`, `TABLE_EXISTS`, `TABLE_IN_USE`, `STORAGE_FULL`.
- Dishes have no photos.
- The owner calls give no currency yet, so the dashboard assumes rupees.

What the calls return, as built:

- `me`, `otp/verify`, `google` and `logout` answer with `signedIn`, `phone` (only the last digits),
  `email` and `needsGoogle`.
- `reward` answers with `percent`, `uses` and `remaining` (null for a guest), or `reward: null`.
- `google` is sent the ID token as `credential`. The server must verify it.
- Error codes here: `OTP_INVALID`, `OTP_EXPIRED`, `IDENTITY_IN_USE`, `SIGN_IN_FAILED`.

## The owner's phone app

`/phone` installs as its own app. It only shows the live orders, using `GET /owner/orders`: it has
no button that changes anything. That is how the screen is built, not a permission. The same
sign-in still works on the dashboard, so the backend should be able to give the phone app a sign-in
that can only read.

The app notifies while it is open. To notify while it is closed, the backend has to send Web Push
messages. Proposed, and not yet called by the app:

| Call                               | What it does                            |
| ---------------------------------- | --------------------------------------- |
| `GET /owner/push/key`              | The public key to sign up with          |
| `POST /owner/push/subscriptions`   | Keep this phone's `endpoint` and `keys` |
| `DELETE /owner/push/subscriptions` | Stop sending to this phone              |

- Only a signed-in owner or manager can add a phone, and it only hears of their own restaurant.
- Send one message when an order is placed: `type` (`order.waiting`), `orderId`, `orderNumber` and
  `tableLabel`. Nothing else: it can show on a locked screen.
- Stop sending on sign-out, when the person is removed, and when the push service says the phone is
  gone. The private key never leaves the server.

## Platform administrator

Proposed too. Whoever runs the service signs in like staff, and `GET /staff/me` answers with the
role `ADMIN`. They belong to no restaurant: every owner, kitchen and TV call refuses them.

| Call                            | What it does                            |
| ------------------------------- | --------------------------------------- |
| `GET /admin/restaurants`        | `id`, `name`, `ownerEmail` and `active` |
| `POST /admin/restaurants`       | Add one: `name` and `ownerEmail`        |
| `PATCH /admin/restaurants/{id}` | Switch it off or on: `active`           |

- These calls are refused to everyone else (`FORBIDDEN`). No reply holds an order or an amount.
- The same owner cannot have two restaurants of one name (`RESTAURANT_EXISTS`).
- A switched-off restaurant takes no customers, and its staff calls are refused
  (`RESTAURANT_UNAVAILABLE`). Nothing is deleted.
- Open: how a new owner gets a password (an emailed invitation?), how administrators are created, and
  what happens to unpaid bills when a restaurant is switched off. The sample stops everything.

## Kitchen screen

Proposed too. Every call needs a paired kitchen screen of that restaurant; an owner's sign-in is
not enough. No reply has a price.

| Call                                 | What it does                          |
| ------------------------------------ | ------------------------------------- |
| `GET /kitchen/orders`                | Orders, oldest first                  |
| `POST /kitchen/orders/{id}/status`   | Move an order on, or cancel it        |
| `PUT /kitchen/orders/{id}/eta`       | A new ready time, in minutes from now |
| `POST /kitchen/orders/{id}/seen`     | "Hurry Up" has been seen              |
| `GET /kitchen/dishes`                | Today's dishes                        |
| `PUT /kitchen/dishes/{id}/available` | Sold out, or back in stock            |
| `GET /kitchen/events`                | Live messages, as for customers       |

- `status` is sent `to` and `expectedVersion`, with `reason` when cancelling.
- Allowed: accepted to preparing, preparing to ready, ready to served, and accepted or preparing
  to cancelled. The kitchen is never sent an order that was not accepted.
- `undoTo` on an order says where a wrong tap can go back to. The backend decides for how long.
- `GET /owner/orders` also says `hurrySeen`.
- Extra error code: `INVALID_TRANSITION`.

## TV screen

Proposed too. Every call needs a paired TV, which can only read, for one restaurant.

| Call                  | What it does                 |
| --------------------- | ---------------------------- |
| `GET /display/board`  | Orders to show, oldest first |
| `GET /display/events` | Live messages                |

- Each order has `id`, `orderNumber`, `tableLabel`, `status`, `estimatedReadyAt` and `lines` with
  only `name` and `quantity`. No prices, notes or anything about the customer.
- Only accepted, preparing and ready orders. The backend leaves out an order that has been
  ready for more than 15 minutes.

## SMS codes

The frontend only sends the phone number and the typed code. The backend makes a new random code
each time, sends it through an SMS provider and keeps the provider's key secret. It should limit
tries and resends. The sample data uses 20 fixed codes in turn.

## The backend must check

- One restaurant never sees another's data, and one customer never sees another's orders.
- Table, availability, options, quantities and text length, again, when the order is made.
- Changes are accepted only as JSON from our own website, with rate limits. The app sends every POST
  as JSON, an empty one as `{}`.
- Card numbers and payment secrets never touch the frontend.

The API is expected on the same address as the website, under `/api`. More in
[security-review.md](security-review.md).

## Questions for the backend

1. Ordering needs table, menu, order and billing data. How is that kept consistent?
2. Which payment provider?
3. How long should a table session last?
4. Should menus mark "contains egg"?
5. How does a new manager get a password, and how is a forgotten one reset?
6. Should "Mark as paid" ask whether it was cash, UPI or card?
