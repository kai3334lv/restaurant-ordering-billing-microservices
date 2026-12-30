# Restaurant ordering (frontend)

React app for a restaurant ordering and billing system. It has a customer page (opened by scanning
the QR code on the table), a kitchen screen, an owner dashboard and a TV screen.

So far: project setup, the colours and shared components, and empty pages for the four screens.

## Running it

You need Node 22.22 or newer.

```sh
npm install
npm run dev
```

The screens are at `/t/:tableToken` (customer), `/kitchen`, `/owner` and `/display` (TV).

There is no backend yet.

## Checking

- `npm run check` for types, lint, formatting, tests and the build
- `npm run test:e2e` for the browser tests (first time: `npx playwright install chromium webkit`)

## Folders

- `src/features` one folder per screen
- `src/design-system` colours and shared components
- `src/lib/api` everything that talks to the backend
- `docs` plan, decisions and daily notes

The backend address goes in `VITE_API_BASE_URL` (see `.env.example`).
