/* Emberfall's service worker: it lets the game open with no network. It sits at the root of the site because
   a worker only sees the requests of pages at or below its own folder.

   Every file of the game is asked of the server first and a copy is kept; the copy answers only when the
   server cannot be reached. Never the other way round: a merge to main is the deploy, and a worker that
   answered from its copy first would hold players on the version they first saw. There is no list of files
   and no version number here to keep up to date: what is kept is what a page asked for. */
const KEPT_FILES = 'emberfall-files';

/* 'no-cache' makes the browser check its own copy with the server on every request. Without it the browser
   reuses a file for as long as the host allows (ten minutes on GitHub Pages) and a player could run new and
   old modules together. */
const askServer = (request) => fetch(request, { cache: 'no-cache' });

async function freshOrKept(event) {
  const kept = await caches.open(KEPT_FILES);
  try {
    const fresh = await askServer(event.request);
    if (fresh.ok) event.waitUntil(kept.put(event.request, fresh.clone()));
    return fresh;
  } catch (unreachable) {
    const copy = await kept.match(event.request);
    if (!copy) throw unreachable;
    return copy;
  }
}

/* A new worker replaces the old one at once, in open pages too: it holds nothing tied to a version, and a
   game left open for days as an installed app would otherwise never get it. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
/* Anything else (the web font, a POST) goes to the network as if there were no worker. */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isFileOfTheGame = request.method === 'GET' && new URL(request.url).origin === self.location.origin;
  if (isFileOfTheGame) event.respondWith(freshOrKept(event));
});
