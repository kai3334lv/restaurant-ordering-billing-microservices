# Day 29: a page for running the service

Restaurants (Phase 1):

- New page, `/admin`, for whoever runs the service. It has its own sign-in.
- Add a restaurant with its owner's email, and switch one off or on again.
- A switched-off restaurant takes no orders, and its dashboard, phone app, kitchen and TV say it is
  switched off. Nothing is deleted.
- The administrator cannot see any restaurant's orders or money.

Still on sample data: only the sample restaurant has tables and a menu. Added ones are entries in
the list until there is a backend. 226 unit tests and 89 browser tests pass, with three skipped.

<img src="screenshots/day-29/platform-admin.png" width="300" alt="The platform admin page" />
