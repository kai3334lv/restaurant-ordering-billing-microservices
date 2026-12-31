# Day 23: one command for the phone, and a busy day

Trying it on a phone:

- `npm run phone` now does it: it builds the app with sample data, starts it on your Wi-Fi and
  prints the addresses to open.
- It sends the phone a few files. The development server sends about a hundred, and an iPhone's home
  screen app stopped partway through them.

Getting ready for release (Phase 7):

- Tried a day with 400 orders on a slowed-down computer. The owner's orders and money screens drew
  every finished order and every bill at once.
- Both now show 20, with "Show more" for the older ones. A bill that is still owed, or has a refund
  asked for, is always shown.
- The orders screen went from 3.2 to 1.4 seconds. The money screen still takes a few seconds in this
  test, nearly all of it the pretend backend. The kitchen, TV and phone app were quick already.

205 unit tests and 84 browser tests pass, with three skipped. The timings are from the development
build, and still need checking on a real tablet.

<img src="screenshots/day-23/owner-money.png" width="600" alt="The owner's money screen" />
