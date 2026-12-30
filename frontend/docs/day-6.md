# Day 6: fixing it for phones

- Narrow phones (280px and 320px) and large text no longer scroll sideways.
- Double tapping "Add to cart" added the dish twice. Fixed.
- After tapping "Pay", a second tap could land on "Back to the menu". Fixed.
- The build now supports older phones: iOS 15.4 and Chrome 93 upwards.
- The iPhone tests kept crashing on my computer. They pass when run one at a time.

110 unit tests and 41 browser tests (iPhone, Android, desktop and TV sizes) pass. I have not tried
it on a real phone or a very old one yet.

Next: sign-in and the 5% discount.

<img src="screenshots/day-6/small-phone-menu.png" width="200" alt="Menu on a narrow phone" />
<img src="screenshots/day-6/small-phone-dish.png" width="200" alt="Dish on a narrow phone" />
<img src="screenshots/day-6/small-phone-bill.png" width="200" alt="Bill on a narrow phone" />
