const { getDefaultConfig } = require("expo/metro-config");

// Without the address the site would look for the server on the visitor's own computer: better no deploy at all.
if (process.env.NETLIFY && !/^https:\/\/[^/]+\/?$/.test(process.env.EXPO_PUBLIC_API_URL ?? "")) {
  throw new Error("Set EXPO_PUBLIC_API_URL in Netlify (Project configuration -> Environment variables), e.g. https://my-api.onrender.com");
}

module.exports = getDefaultConfig(__dirname);
