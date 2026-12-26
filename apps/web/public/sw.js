/* global self, URL, fetch, Response */
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Only top-level app navigations get a fallback. Never cache or replay authenticated requests.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !["/", "/chat"].includes(url.pathname)) return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="en"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Twiggy Genie · Offline</title>
      <style>body{font:18px/1.5 system-ui;background:#fffcf5;color:#153c34;margin:15vh auto;max-width:28rem;padding:2rem}a{color:#a33219}</style>
      <main><strong>Twiggy Genie</strong><h1>You’re offline</h1>
      <p>Reconnect to sign in, review your cart or check an order.</p>
      <a href="/chat">Try again</a></main></html>`,
          { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
        ),
    ),
  );
});
