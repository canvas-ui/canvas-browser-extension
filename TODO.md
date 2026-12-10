# TODO

- **Connect can lose its token to a concurrent 401.** `handleConnect` sets
  `apiClient.userToken`, then awaits two pings before `/auth/me`. Any request
  that is already in flight with the old (empty) token and comes back 401 runs
  `handleAuthExpired`, which sets `apiClient.userToken = null`, so the connect
  fails with "Authentication failed". About twenty handlers also call
  `apiClient.initialize()` from stored settings on their own. Fix: one
  `ensureApiClientReady()` path, and a connect generation counter so that a
  401 from an older token does not clear a newer one.

- **Saved website mirrors in the viewer.** `viewer/viewer.html` renders a saved
  HTML copy from its bytes in a sandboxed `srcdoc` frame. That is complete for
  single-file pages (Save page, the capture role), but a website mirror (rule
  download `kind: website`) is an `index.html` whose styles and images are
  separate files next to it, and they do not load. Serving a mirror folder
  needs a route that resolves relative paths inside the copy's folder.
