import type { KeyValueStore } from "./types";

// The browser has no Keychain. The refresh token stays in localStorage, so the user isn't asked to sign in on every
// visit; what protects it is that no foreign script can run on the page (Content-Security-Policy in netlify.toml), that it
// changes with every use, and that the server ends the session when an old one shows up. A cookie wouldn't work: the
// API is on another domain, and Safari blocks such cookies.
const webStore: KeyValueStore = {
  get: async (key) => localStorage.getItem(key),
  set: async (key, value) => localStorage.setItem(key, value),
  remove: async (key) => localStorage.removeItem(key),
};

export const secureStorage = webStore;
export const storage = webStore;
