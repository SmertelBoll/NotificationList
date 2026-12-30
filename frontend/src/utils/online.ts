// The browser says when the connection is back (online.web.ts); the app notices with its next sync.
export const onOnline = (_listener: () => void) => () => {};
