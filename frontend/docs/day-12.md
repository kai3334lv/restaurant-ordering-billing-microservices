# Day 12: staff sign-in and screen pairing

This finishes what the frontend can do for Phase 1. Where each phase stands is in
[phases.md](phases.md).

- The owner dashboard asks for an email and password. There is a sign-out button.
- A manager can sign in too, but has no settings and cannot give refunds.
- The kitchen screen and the TV are paired once with a six-digit code from the owner's Settings.
  The owner can remove a screen, and it goes back to asking for a code.
- Signing in as the owner does not open the kitchen screen, so preparation status stays with the
  kitchen.
- Five wrong passwords or codes lock further tries for a minute.

All of this is on sample data. Real protection has to come from the backend, which must check every
request itself. Until then the screens only look locked, so they must not be given real data.

To try it, run `npm run dev:mock` and sign in with `owner@example.com` and `sample-password`, both
made up. Pairing works between tabs of one browser.

157 unit tests and 64 browser tests pass. The sign-in and pairing also worked in Chrome, Edge,
Brave, Firefox and Safari's engine, on phone and computer sizes.

<img src="screenshots/day-12/owner-sign-in.png" width="220" alt="Owner sign-in" />
<img src="screenshots/day-12/owner-screens.png" width="220" alt="Screens in the owner's settings" />
<img src="screenshots/day-12/kitchen-pairing.png" width="360" alt="Kitchen screen asking for its code" />
<img src="screenshots/day-12/tv-pairing.png" width="360" alt="TV asking for its code" />
