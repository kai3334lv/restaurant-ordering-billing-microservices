# Day 18: the dashboard rings

An order waiting to be confirmed now makes itself heard: the chime a customer hears, twice.

- It rings on any tab of the dashboard, once for each new order, up to ten seconds after it is
  placed. The dashboard does not have live messages yet; it loads the orders that often.
- Signing in turns the sound on. After a reload the button says "Sound off" until it is tapped,
  because browsers only allow sound after a tap.
- Turning it on rings once, so you know what to listen for.
- The dashboard has to be open, with the screen awake. A phone on silent may not play it.

The sound is our own, made in the browser. It is not Apple's recording.

186 unit tests and 71 browser tests pass, with two skipped, and the sample journey also passed in
Chrome, Edge, Brave and Firefox. The test version of Safari's engine has no sound, so it still needs
to be heard on a real iPhone.

<img src="screenshots/day-18/owner-orders.png" width="220" alt="The sound button on the dashboard" />
