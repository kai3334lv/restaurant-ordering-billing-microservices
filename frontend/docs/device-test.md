# Trying it on real devices

A checklist for Phase 7. It takes an iPhone and the computer, plus a tablet and a TV if there are
any. Run `npm run phone` on the computer, keep every device on the same Wi-Fi and use the address it
prints.

It is all sample data, and **each device keeps its own**. An order placed on one device does not
appear on another, so to follow an order from table to kitchen, stay on one device. Do not send
money: the UPI code is a sample.

## iPhone, with the sound on and Silent mode off

- [ ] On the computer, open the printed address, ending in `/owner` instead of `/phone` (not
      `localhost`). Sign in and open Tables. Scan table T01's code with the iPhone camera. The menu
      opens with a welcome.
- [ ] No page scrolls sideways, text is readable and buttons are easy to tap.
- [ ] Add a dish, place the order, and open the bill. The UPI code is square and fits the screen.
- [ ] In a second tab, open `/owner` and sign in. The order is waiting; accept it.
- [ ] Open `/kitchen` and turn the sound on. Under Test controls, order a dish and then accept the
      waiting order. It rings.
- [ ] Tap "Start cooking", then "Undo". No ring.
- [ ] Lock the phone, unlock it, tap the screen once, and repeat the order. It still rings.
- [ ] Open `/phone`, add it to the Home Screen and open it from the icon. Sign in, then use
      "Customer: order a dish" under Test controls. The order appears.

## Tablet, as the kitchen screen

- [ ] Sign in at `/owner`, then open `/kitchen`. No pairing code is asked for.
- [ ] Orders can be read from where the cook stands, and the buttons can be hit with a finger.

## TV

- [ ] Sign in at `/owner`, then open `/display`.
- [ ] Table names and order status can be read from across the room, and nothing is cut off at the
      edges.

## Printed codes

- [ ] Print the codes from the Tables tab (opened at the printed address, not `localhost`). Each one
      scans with the camera from about 20 cm.

Only the sample tables work on another device. A table added, or given a new code, on the computer is
not known to the phone.

## Cannot be checked this way

These need an `https` address, so they wait for hosting: the screen staying awake, phone alerts, and
installing the app on Android.

## Writing down a problem

Note the device, the browser, what you tapped and what happened. A screenshot helps.
