const CACHE_NAME = "review-path-v14";
const BADGE_STATE_CACHE = "review-path-badge-v1";
const BADGE_STATE_URL = new URL("/__review_path_badge__", self.location.origin).href;
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./logic.js",
  "./notifications.js",
  "./concept-articles.js",
  "./concept-articles-foundations.js",
  "./concept-articles-advanced.js",
  "./concept-articles-expansion-foundations.js",
  "./concept-articles-expansion-core.js",
  "./concept-articles-expansion-advanced.js",
  "./levels.js",
  "./question-additions.js",
  "./question-expansion-foundations.js",
  "./question-expansion-core.js",
  "./question-expansion-advanced.js",
  "./assessments.js",
  "./manifest.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => ![CACHE_NAME, BADGE_STATE_CACHE].includes(key)).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const requestUrl = new URL(event.request.url);
  if (event.request.method !== "GET" || requestUrl.pathname.startsWith("/api/")) return;
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") return response;
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
    )
  );
});

async function readBadgeCount() {
  const cache = await caches.open(BADGE_STATE_CACHE);
  const response = await cache.match(BADGE_STATE_URL);
  return response ? Math.max(0, Number(await response.text()) || 0) : 0;
}

async function writeBadgeCount(count) {
  const cache = await caches.open(BADGE_STATE_CACHE);
  await cache.put(BADGE_STATE_URL, new Response(String(Math.max(0, count))));
}

async function clearBadge() {
  await writeBadgeCount(0);
  if (typeof self.navigator.clearAppBadge === "function") await self.navigator.clearAppBadge();
}

async function incrementBadgeWhenBackgrounded() {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (windows.some((client) => client.visibilityState === "visible")) {
    await clearBadge();
    return;
  }
  const count = (await readBadgeCount()) + 1;
  await writeBadgeCount(count);
  if (typeof self.navigator.setAppBadge === "function") await self.navigator.setAppBadge(count);
}

self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title || "Review Path coach", {
      body: data.body || "One three-minute Python review keeps your L6 judgment warm.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: `review-path-${data.date || "today"}-${data.slot || "coach"}`,
      renotify: false,
      data: { url: data.url || "/" }
    }),
    incrementBadgeWhenBackgrounded()
  ]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(Promise.all([
    clearBadge(),
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        existing.navigate(targetUrl);
        return existing.focus();
      }
      return self.clients.openWindow(targetUrl);
    })
  ]));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_BADGE") event.waitUntil(clearBadge());
});
