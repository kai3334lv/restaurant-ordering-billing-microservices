# Day 24: screens that nobody is watching

Getting ready for release (Phase 7):

- A kitchen screen or TV can fail to load, for example just after a new release. It used to wait
  for someone to press "Try again".
- Now it tries again by itself every 30 seconds.
- It only reloads once the website answers. Reloading without a connection would leave the
  browser's own error page, which never comes back.

205 unit tests and 85 browser tests pass, with three skipped. Not yet tried on a real TV.
