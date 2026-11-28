const CACHE_NAME = "edufill-cache-v3"; // Version bump taaki purana broken cache auto-delete ho jaye

self.addEventListener("install", (event) => {
  self.skipWaiting(); // Naya SW turant activate ho
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cache) => {
            if (cache !== CACHE_NAME) {
              return caches.delete(cache);
            }
          })
        )
      )
      .then(() => self.clients.claim()) // Open tabs turant naye SW par switch ho jayein
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // 1. POST, PUT, DELETE, OPTIONS (jaise /api/notifications/send) ko bilkul touch mat karo
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // 2. Non-HTTP requests (chrome-extension://, data:, blob:) ko skip karo
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  // 3. Local dev server par SW bypass rakho taaki Vite HMR aur local backend clean chalein
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    return;
  }

  // 4. Cross-origin requests (Firestore, Firebase Auth, Render Backend API, Cloudinary) ko bypass karo
  if (url.origin !== self.location.origin) {
    return;
  }

  // 5. Same-origin API aur Socket.IO routes ko bhi cache mat karo
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/socket.io")) {
    return;
  }

  // 6. Baaki sirf same-origin static files/pages ke liye Network-First + safe cache fallback
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          networkResponse.type === "basic"
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(request);
        return cachedResponse || Response.error();
      })
  );
});