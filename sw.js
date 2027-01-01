/* Emberfall's service worker: it lets the game open with no network. It sits at the root of the site because
   a worker only sees the requests of pages at or below its own folder.

   The server is asked first and the copy answers only when the server cannot be reached. Never the other way
   round: a merge to main is the deploy, and a worker that answered from its copy first would hold players on
   the version they first saw. There is no list of files and no version number here to keep up to date.

   For the code (everything but the pictures) that choice is made once per page load, when the page itself is
   asked for, and holds for every file of that load: all from the server or all from the copy. Made one file
   at a time, a connection that drops in the middle of a load would leave a page running the server's new
   files beside the copy's old ones, without a word. */
const KEPT_FILES = 'emberfall-files';
const PICTURES = new URL('art/', self.location).href;
/* Whether the page last opened came from the copy. A restarted worker has forgotten, and then says no: code
   it cannot place comes from the server or not at all, which shows the page's loading line, never a mix. */
let isCopyLoad = false;

/* 'no-cache' makes the browser check its own copy with the server on every request. Without it the browser
   reuses a file for as long as the host allows (ten minutes on GitHub Pages) and a player could run new and
   old modules together. */
const askServer = (request) => fetch(request, { cache: 'no-cache' });

const keep = async (request, response) => (await caches.open(KEPT_FILES)).put(request, response);
async function askServerAndKeep(event) {
  const fresh = await askServer(event.request);
  if (fresh.ok) event.waitUntil(keep(event.request, fresh.clone()));
  return fresh;
}
async function fromCopy(request) {
  const kept = await caches.open(KEPT_FILES);
  return (await kept.match(request)) || Response.error();
}
async function page(event) {
  try {
    const fresh = await askServerAndKeep(event);
    isCopyLoad = false;
    return fresh;
  } catch {
    // The server cannot be reached: this page, and all the code it asks for, comes from the copy.
    isCopyLoad = true;
    return fromCopy(event.request);
  }
}
const code = (event) => (isCopyLoad ? fromCopy(event.request) : askServerAndKeep(event));
/* A picture is not code: an old one beside a new one breaks nothing, so each falls back by itself. */
async function picture(event) {
  try {
    return await askServerAndKeep(event);
  } catch {
    // The server cannot be reached: the picture as it was last seen, or none.
    return fromCopy(event.request);
  }
}
const answerFor = (request) => {
  if (request.mode === 'navigate') return page;
  return request.url.startsWith(PICTURES) ? picture : code;
};

/* A new worker replaces the old one at once, in open pages too: it holds nothing tied to a version, and a
   game left open for days as an installed app would otherwise never get it. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
/* Left to the network as if there were no worker: another host's file (the web font), anything but a GET,
   and a request the page marked as a question to the server only. The page asks those to learn whether the
   server has newer code than it is running (lookForNewerCode in js/ui/app-shell.js): the answer must be the
   server's whatever this load came from, and must not enter the copy. */
const SERVER_ONLY = 'X-Server-Only';
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isFileOfTheGame = request.method === 'GET' && new URL(request.url).origin === self.location.origin;
  if (isFileOfTheGame && !request.headers.has(SERVER_ONLY)) event.respondWith(answerFor(request)(event));
});
