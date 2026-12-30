// The site's service worker: opens the site without the internet and shows the reminders the server sends.
//
// A version of the site is one index.html and the files it leads to. Their names carry a hash of the content, so a file never
// changes. While online, the page always comes from the network, so a new deploy is seen at once; a new version replaces
// the stored one only when all of its files are here. The files of the version before stay for pages still open.

const PAGE = "page";
const FILES = "files";
const PAGE_KEY = "/";
const VERSIONS_KEY = "/versions";
// Small files with constant names: from the network, else the stored copy.
const CONSTANT = ["/manifest.webmanifest", "/manifest-light.webmanifest", "/favicon.ico", "/icons/icon-192.png", "/icons/badge.png"];
// How long to wait for the network before showing the stored page.
const PAGE_WAIT_MS = 4000;

const isPage = (response) => response.ok && (response.headers.get("content-type") || "").includes("text/html");
const isFile = (response) => response.ok && !(response.headers.get("content-type") || "").includes("text/html");
const isHashed = (path) => path.startsWith("/_expo/") || path.startsWith("/assets/");
// Paths in quotes with a hash in the name: "/assets/….<hash>.ttf", "/_expo/static/js/web/index-<hash>.js".
const filesIn = (text) => [...new Set([...text.matchAll(/["'`](\/(?:_expo|assets)\/[^"'`\\\s?()<>]+[.-][0-9a-f]{32}\.[a-z0-9]+)["'`]/g)].map((match) => match[1]))];

const fileFrom = async (files, path) => {
  const stored = await files.match(path);
  if (stored) return stored;
  const response = await fetch(path);
  if (!isFile(response)) throw Object.assign(new Error(`${path}: ${response.status}`), { missing: response.status === 404 });
  await files.put(path, response.clone());
  return response;
};

let saving = Promise.resolve();
const saveVersion = (html) => {
  saving = saving.catch(() => {}).then(() => save(html));
  return saving;
};

const save = async (html) => {
  // Not our page: e.g. the host's own "site not available".
  if (!html.includes("/_expo/static/js/")) return;
  const page = await caches.open(PAGE);
  const stored = await page.match(PAGE_KEY);
  if (stored && (await stored.text()) === html) return;

  const files = await caches.open(FILES);
  const wanted = new Set(filesIn(html));
  for (const path of [...wanted]) {
    const response = await fileFrom(files, path);
    if (path.endsWith(".js")) filesIn(await response.text()).forEach((name) => wanted.add(name));
  }
  // A picture or a font the site doesn't have after all is no reason to stay without the rest; a broken connection is.
  await Promise.all([...wanted].map((path) => fileFrom(files, path).catch((error) => (error.missing ? wanted.delete(path) : Promise.reject(error)))));

  const versions = await page.match(VERSIONS_KEY);
  const previous = versions ? (await versions.json())[0] : [];
  await page.put(PAGE_KEY, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  await page.put(VERSIONS_KEY, Response.json([[...wanted], previous]));

  const keep = new Set([...wanted, ...previous, ...CONSTANT]);
  for (const request of await files.keys()) if (!keep.has(new URL(request.url).pathname)) await files.delete(request);
};

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const files = await caches.open(FILES);
      await Promise.all(CONSTANT.map((path) => fetch(path, { cache: "no-cache" }).then((response) => isFile(response) && files.put(path, response)).catch(() => {})));
      const response = await fetch(PAGE_KEY, { cache: "no-store" });
      if (isPage(response)) await saveVersion(await response.text());
    })()
  );
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const openPage = async (event) => {
  const network = fetch(event.request).then((response) => {
    if (isPage(response)) {
      const copy = response.clone();
      event.waitUntil(copy.text().then(saveVersion).catch((error) => console.warn("version not stored:", error)));
    }
    return response;
  });
  event.waitUntil(network.catch(() => {}));

  const stored = await (await caches.open(PAGE)).match(PAGE_KEY);
  if (!stored) return network;
  const late = new Promise((resolve) => setTimeout(resolve, PAGE_WAIT_MS));
  const response = await Promise.race([network.catch(() => undefined), late]);
  // The host is in trouble: the stored page works.
  return response && response.status < 500 ? response : stored;
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(event));
  else if (isHashed(url.pathname)) event.respondWith(caches.open(FILES).then((files) => fileFrom(files, url.pathname)).catch(() => Response.error()));
  else if (CONSTANT.includes(url.pathname)) event.respondWith(fetch(request).catch(async () => (await (await caches.open(FILES)).match(url.pathname)) || Response.error()));
});

// ---- reminders ----

// A clock a few minutes off is no reason to drop one that has just come.
const CLOCK_ERROR_MS = 5 * 60 * 1000;

self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data.json();
  } catch {
    return;
  }
  // The push service drops late ones by itself; this is for a phone that got it in time but woke up later.
  if (data.expiresAt && Date.now() > data.expiresAt + CLOCK_ERROR_MS) return;
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge.png",
      tag: data.tag,
      renotify: true,
      data: { url: data.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url.href);
      const focused = await open.focus().catch(() => open);
      focused.postMessage({ type: "open", url: url.pathname });
    })()
  );
});
