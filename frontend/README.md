# Restaurant ordering (frontend)

React app for a restaurant ordering and billing system. It has a customer page (opened by scanning
the QR code on the table), a kitchen screen, an owner dashboard and a TV screen.

So far: the customer pages (menu, ordering, tracking, bill and payment, sign-in discount), the
kitchen screen, the owner dashboard (orders, menu, tables with QR codes, money, sales, settings) and
the TV screen.
Payments, SMS and Google sign-in are only pretend. It is built for current browsers and for iOS 15.4
and Chrome 93 upwards.

## Running it

You need Node 22.22 or newer.

```sh
npm install
npm run dev
```

The screens are at `/t/:tableToken` (customer), `/kitchen`, `/owner`, `/phone`, `/display` (TV) and `/admin` (whoever runs the service).

There is no backend yet. To try it with made-up data, run `npm run dev:mock` and open `/t/demo`
(customer), `/kitchen`, `/owner` and `/display` in tabs of the same browser. The made-up data is kept in the
browser, so they only share it on the same device and browser. The "Test controls" at the top stand
in for the payment company and the staff. The pretend SMS code is shown up there too.

The owner dashboard asks for a sign-in: `owner@example.com` or `manager@example.com`, password
`sample-password` (made up, and only in the sample data). `/admin` takes `admin@example.com`. Where the owner is signed in, the kitchen
screen and TV open by themselves; another device asks once for a pairing code from the owner's
Settings. An order reaches the kitchen once it is accepted on the dashboard, with the usual cooking
time set there.

The owner's phone app is at `/phone`: live orders to look at, with alerts. Open it on the phone and
press "Install app" (on an iPhone: Share, then "Add to Home Screen"). Installing and alerts need an
`https` address, or `localhost`.
On an iPhone the app on the home screen keeps its own sample data, so place an order there with
"Customer: order a dish" under Test controls.

To try it on your phone, connect the phone to the same Wi-Fi, run `npm run phone` and open one of
the addresses it prints. It uses made-up data, and there are no alerts, because the address is not
`https`. Run it again after changing the code.

## Checking

- `npm run check` for types, lint, formatting, tests and the build
- `npm run test:e2e` for the browser tests (first time: `npx playwright install chromium webkit`)

## Folders

- `src/features` one folder per screen
- `src/design-system` colours and shared components
- `src/lib/api` everything that talks to the backend
- `src/mocks` the made-up backend
- `docs` plan, decisions and daily notes

The backend address goes in `VITE_API_BASE_URL` (see `.env.example`). On the live site it must be a
path such as `/api` or an `https://` address. See the [security review](docs/security-review.md)
before putting it online.
