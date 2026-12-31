# Day 33: Phase 0 finished, Phase 7 next

- GitHub now runs the frontend's checks after every push: types, lint, formatting, unit tests, the
  build and the browser tests. The first run passed in three and a half minutes. It only tests, and
  deploys nothing. The file is `.github/workflows/frontend-checks.yml`, outside the frontend folder.
- That finishes Phase 0. The project is now in Phase 7, release.
- Wrote a [checklist](device-test.md) for trying the screens on a real iPhone, tablet and TV.
- Deleted the empty `.github/workflows/deploy.yml`, which GitHub was reporting as a failed run on
  every push.
- Noted where we stopped, and what comes next, in [phases.md](phases.md).

No new screenshots: nothing on screen changed.
