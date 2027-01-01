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

/* ---------- "is there newer code on the server?", asked by a page the player has come back to ---------- */
/* A page left open keeps running the code it loaded. Only the code is compared (the page, its styles and its
   scripts), not the pictures: a picture is asked of the server again each time it is drawn. The files are
   compared by their text, which works on any static host; an ETag is not there to rely on everywhere. */
const CODE = /(\/|\.html|\.css|\.js)$/;
const isCode = (request) => CODE.test(new URL(request.url).pathname);

async function newerThanKept(kept, request) {
  const [fresh, copy] = await Promise.all([askServer(request), kept.match(request)]);
  const [freshText, keptText] = await Promise.all([fresh.clone().text(), copy.text()]);
  return fresh.ok && freshText !== keptText ? { request, fresh } : null;
}
/* Every file is fetched before any is stored: were the network to drop halfway, the copy would otherwise be
   half one version and half the next, and that is what an offline player would be given. */
async function keepNewerCode() {
  const kept = await caches.open(KEPT_FILES);
  const codeRequests = (await kept.keys()).filter(isCode);
  const newer = (await Promise.all(codeRequests.map((request) => newerThanKept(kept, request)))).filter(Boolean);
  await Promise.all(newer.map(({ request, fresh }) => kept.put(request, fresh)));
  return newer.length > 0;
}
/* Every open page is told, not only the one that asked: they all run the old code, and now that the copy is
   the new one, none of them would find a difference by asking again. */
async function answerIsCodeNewer() {
  // No network: nothing newer can be known, and nothing was stored. The next return to the page asks again.
  const isCodeNewer = await keepNewerCode().catch(() => false);
  for (const client of await self.clients.matchAll()) client.postMessage({ isCodeNewer });
}

/* A new worker replaces the old one at once, in open pages too: it holds nothing tied to a version, and a
   game left open for days as an installed app would otherwise never get it. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
/* The one question a page asks; see askWorkerForNewerCode in js/ui/app-shell.js. */
self.addEventListener('message', (event) => event.waitUntil(answerIsCodeNewer()));
/* Anything else (the web font, a POST) goes to the network as if there were no worker. */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isFileOfTheGame = request.method === 'GET' && new URL(request.url).origin === self.location.origin;
  if (isFileOfTheGame) event.respondWith(freshOrKept(event));
});
