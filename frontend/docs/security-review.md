# Security review of the frontend (Day 16)

A review of the code in `frontend/`, with a few automated checks. It is not a penetration test, and
there is no backend yet to test against. The browser is not where the real protection sits: the
backend has to check everything again.

## Checked and found fine

- `npm audit` reports no known problems in the packages.
- No keys or passwords in the files or their history. Only `.env.example` is tracked.
- The built app has no sample data, sample password or source maps.
- Text from customers or the server is never turned into HTML or code.
- Server replies are checked before use, and links and pictures must use safe addresses.
- Error messages from the server are not shown to people.
- The browser stores only the cart and an unsent order or payment. No passwords or sign-in keys.
- Sign-ins and pairings are meant to live in cookies the page cannot read.

## Fixed

| Problem                                                       | Fix                                             |
| ------------------------------------------------------------- | ----------------------------------------------- |
| Nothing limited what a page may load or where it sends data   | A content security policy in every build        |
| Some requests were not marked as JSON                         | Every POST is, so the backend can refuse others |
| A new sign-in or pairing could briefly show the previous data | Old data is dropped                             |
| A build would accept a plain `http://` server address         | The build stops; only your own computer may     |

The data-checking library (Zod) built code from text to run faster. The policy forbids that, so it
is switched off.

The policy was tried with sample data in Chrome, Edge, Brave, Firefox and the test version of
Safari's engine. Signing in with Google and card payment pages will need it widened.

## For the backend

- Check sign-in, role and restaurant on every call. Hiding a button protects nothing.
- Accept changes only as `application/json`, check `Origin`, and keep cookies `HttpOnly`, `Secure`
  and `SameSite`.
- The table session ID is part of the web address, so it ends up in logs. It must be useless without
  the session cookie.
- Limit tries on passwords, pairing codes and SMS codes, and how fast one table can order.
- Put the API on the same address as the website, under `/api`. On another address the browser would
  not send the sign-in cookies as the app is written.

## For hosting

The policy cannot do these from inside the page:

- Serve over https only, with `Strict-Transport-Security`.
- Stop other websites framing the app: `Content-Security-Policy: frame-ancestors 'none'`.
- Send `X-Content-Type-Options: nosniff`.
- Table codes are part of the web address, so keep access logs private.

## A copied table QR code (Day 17, changed on Day 19)

Orders go to the kitchen before anything is paid, so a photo of a table's QR code was enough to
order from somewhere else. Now every order waits on the dashboard until the owner or manager accepts
it. Until then the kitchen and TV do not show it.

This depends on looking at the table before accepting. The backend should also limit how often one
table can order, and end table sessions after a few hours.

## Screens without a code (Day 19)

Where the owner is signed in, a kitchen screen or TV pairs by itself. On a shared tablet, sign out
on the dashboard afterwards: the screen stays paired, and staff cannot open the owner's pages.

## Not tested

Real phones, a tablet and a TV, and anything that needs the backend or a payment provider. `npm run
dev:mock -- --host` opens the sample server to everyone on your Wi-Fi, so use it only on your own.
