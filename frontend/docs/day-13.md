# Day 13: UPI QR code on the bill

The first step of Phase 5, billing. Where each phase stands is in [phases.md](phases.md).

- After choosing UPI, the bill shows the amount, a button that opens a UPI app, and a QR code.
- The button is for the phone in your hand. The QR code is for paying with another phone, because
  a phone cannot scan its own screen.
- Both use the same link, which will come from the payment company through the backend.
- The code goes away once the payment is confirmed, stopped or expired.
- Scanning or returning from a UPI app does not mark a bill as paid.

The code here is a sample. It names nobody to pay, so no money can be sent with it, and a UPI app
will reject it.

157 unit tests and 64 browser tests pass, and the code also showed correctly in Chrome, Edge,
Brave, Firefox and Safari's engine.

<img src="screenshots/day-13/customer-upi-qr.png" width="220" alt="Bill with a UPI QR code" />
