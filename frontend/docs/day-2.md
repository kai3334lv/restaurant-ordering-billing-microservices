# Day 2: the menu

- Scanning the table QR code now opens the menu, with the restaurant and table name.
- Search, veg and non-veg filter, categories and sorting.
- Made a pretend backend so this works without a real one (`npm run dev:mock`, then `/t/demo`).

Dish names skipped a heading level, so the level now depends on where the card sits. The browser
tests failed at random until I ran two at a time.

`CustomerScreen.tsx` checks the table code and `MenuBrowser.tsx` draws the menu.

<img src="screenshots/day-2/customer-menu.png" width="220" alt="Menu" />
<img src="screenshots/day-2/customer-search.png" width="220" alt="Search" />
<img src="screenshots/day-2/customer-invalid-qr.png" width="220" alt="Wrong QR code" />
