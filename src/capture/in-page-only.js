// single-file-core relays frame data and lazy-load timers through an
// extension background page whenever `globalThis.browser` exists, and Chrome
// defines it for extension scripts too. This capture runs inside the tab on
// its own, so `browser` is hidden before single-file-core loads (it reads the
// global once, at module evaluation) and the in-page paths are used.
Object.defineProperty(globalThis, 'browser', { value: undefined, configurable: true, writable: true });
