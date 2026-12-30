# Restaurant ordering (frontend)

React app for a restaurant ordering and billing system. It has a customer page (opened by scanning
the QR code on the table), a kitchen screen, an owner dashboard and a TV screen.

So far: menu, ordering, order tracking, bill and payment (payments are only pretend). It works on
iPhone (iOS 15.4 or newer) and Android (Chrome 93 or newer).

## Running it

You need Node 22.22 or newer.

```sh
npm install
npm run dev
```

The screens are at `/t/:tableToken` (customer), `/kitchen`, `/owner` and `/display` (TV).

There is no backend yet. To try the customer pages with made-up data, run `npm run dev:mock` and
open `/t/demo`. The "Test controls" at the top stand in for the kitchen and the staff.

To open it on your phone, run `npm run dev:mock -- --host` and use the "Network" address while on
the same Wi-Fi.

## Checking

- `npm run check` for types, lint, formatting, tests and the build
- `npm run test:e2e` for the browser tests (first time: `npx playwright install chromium webkit`)

## Folders

- `src/features` one folder per screen
- `src/design-system` colours and shared components
- `src/lib/api` everything that talks to the backend
- `src/mocks` the made-up backend
- `docs` plan, decisions and daily notes

The backend address goes in `VITE_API_BASE_URL` (see `.env.example`).
