# Decisions

What has been decided for the frontend.

## Basics

- This folder is the frontend only. The backend has not been started.
- React, TypeScript, Vite, React Router, TanStack Query, CSS Modules, Vitest and Playwright.
  TypeScript stays on 6 until the lint tool supports 7.
- Nothing is deployed to AWS yet.

## Rules

- Four screens: customer, kitchen, owner, TV. Built in that order.
- Many restaurants, kept separate. Never hardcode the number of tables or orders.
- Only the kitchen changes how far an order has got. The owner has every other admin right for
  their own restaurant, and can send "Hurry Up", which changes nothing.
- Order status and payment status are separate.
- No prices on the kitchen or TV screens, and no personal details on the TV.
- The TV shows 9 orders per slide, with as many slides as needed.
- The backend works out all money and confirms payments and refunds.
- The kitchen gets an order before it is paid. A customer can cancel only before it is accepted.
- One language and one currency per restaurant. Website and API on one address, under `/api`.

## Sign-in discount (screens built; SMS and Google are pretend)

- Signing in is optional. Guests can order and pay without it, and see "5% discount if signed in".
- It needs a verified phone number and a Google account, both checked on the first day only.
- 5% off the first three fully paid orders at each restaurant. They can all be on the same day.
- The customer stays signed in after closing the browser. Our own cookie does this first, then
  Google automatic sign-in (which does not work on iPhone browsers).
- All phone numbers and Google accounts are saved. A Google account that has used its discounts at
  a restaurant never gets them there again.
- After a year, a phone number can be linked to a different Google account, which gets its own
  three.

## Accepting orders

- Every order arrives on the owner dashboard first. The kitchen and TV get it once the owner or a
  manager accepts it. That is the only accept.
- It arrives already accepted, with the restaurant's usual cooking time (15 minutes until the owner
  changes it). The kitchen can add time.

## The owner's phone app

- A separate small app at `/phone`, installed on the owner's own phone. The dashboard stays on the
  restaurant's computer or tablet.
- It is read only: live orders and alerts. Orders are accepted on the dashboard.
- Alerts work while the app is open. Alerts while it is closed need the backend to send them.

## Platform administrator

- Adds restaurants and switches them off, at `/admin`. Sees no orders or money.
- A switched-off restaurant takes no orders and its staff screens say so. Nothing is deleted.

## Losing the internet

- Every screen says when there is no connection, so that nobody trusts an old list.
- A tap made without one fails at once and says so. It is never held back and sent later.
- A kitchen or TV screen that fails to load tries again every 30 seconds, once the website answers,
  so nobody has to walk over and press a button.

## Welcome

- Scanning a table's code opens "Welcome to" with the restaurant's name, logo, address and the table.
- The owner adds the logo and address under Settings. A large picture is shrunk before it is sent.

## Kitchen screen

- Columns for new, cooking and ready orders, oldest first. No prices.
- Start cooking, ready, served.
- A cancelled order needs a reason, which the customer sees.
- A wrong tap can be undone for two minutes, but not a cancellation.
- "Hurry Up" stays on the order until the kitchen presses "Got it".
- The kitchen can mark a dish sold out. Sound needs one tap to switch on.

## Staff sign-in (screens built; the checks are pretend)

- The owner and manager sign in to the dashboard with email and password.
- A manager has no settings (staff, screens, taking orders) and cannot give refunds. This can be
  made a choice of the restaurant later.
- A kitchen screen or TV is paired once. Where the owner is signed in, this happens by itself when
  the screen is first opened. Another device takes a six-digit code from the owner, which works once
  and for ten minutes. The owner can remove a screen.
- A sign-in alone does not allow kitchen changes: only a paired screen does.
- The app stores no password or code. The backend keeps the sign-in in a secure cookie and checks
  every request.

## TV screen

- Nine orders to a page, oldest first, turning every ten seconds.
- Table, order number, status, minutes left and dishes. No prices, notes or personal details.
- A status changes at once; orders join and leave only when the page turns.
- A ready order stays until served, at most 15 minutes.
- Its pairing can only read the order board.

## Colours

Pearl Oatmilk `#F9F6F1`, Citrus Spice `#D07E42`, Golden Matcha `#B7AD76`, Forest Depth `#181B17`,
and red (`#A8332A`, `#F08A7D` on the TV) only for errors, refunds, deleting and the non-veg
symbol. Green (`#2E7D32`) is only for the veg symbol and switches that are on.

Text on orange is dark, because white is hard to read on it. A status always has an icon and a
word, not just a colour.

## Backend

- Don't invent endpoints, and don't pass made-up data off as real.
- What the customer pages need is in [customer-api-proposal.md](customer-api-proposal.md).
- All requests go through `src/lib/api`.
- Ask for an OpenAPI file once there is a backend.

## Still open

- Who builds the backend, and when?
- Is there a payment gateway account? Until then staff confirm payments.
- How long is a customer remembered? Suggested: one year.
- Can the owner cancel orders? Built as suggested for now: only before cooking starts.
- Is 15 minutes right for how long a ready order stays on the TV?
