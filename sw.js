/* Emberfall's service worker: it lets the game open with no network. It sits at the root of the site because
   a worker only sees the requests of pages at or below its own folder.

   For the code, the server is asked first and a copy answers only when the server cannot be reached. Never the
   other way round: a merge to main is the deploy, and a worker that answered from its copy first would hold
   players on the version they first saw. Pictures are the other way round, see below. There is no list of files
   and no version number here to keep up to date.

   Two rules keep a player from ever running two versions of the code together (the code is everything but
   the pictures):
   - Reading. Server or copy is chosen once per page load, when the page itself is asked for, and holds for
     every code file of that load. Chosen one file at a time, a connection that drops in the middle of a load
     would leave a page running the server's new scripts beside the copy's old ones, without a word.
   - Writing. This worker never writes code into the copy. A page that has started does, in one piece, and
     only the code it was itself given (takeCodeCopy in js/ui/app-shell.js). The copy is one entry,
     replaced by one put: it is the code of one page that started, or it is still the one before. */
const KEPT_FILES = 'emberfall-files';
const CODE_COPY = 'code-copy';
const PICTURES = new URL('art/', self.location).href;
/* The copy's code, as a promise, for as long as the page last opened came from the copy; null when it came
   from the server. A restarted worker has forgotten, and null is then the strict answer: code it cannot
   place comes from the server or not at all, which shows the page's loading line, never a mix. */
let codeOfThisLoad = null;

/* 'no-cache' makes the browser check its own copy with the server on every request. Without it the browser
   reuses a file for as long as the host allows (ten minutes on GitHub Pages) and a player could run new and
   old modules together.

   The one exception is a script's own request for the browser's kept copy ('force-cache'). That is how a
   page reads back, as text, the very files this load was given, which the browser kept when the line above
   fetched them: asking the server again could already be answered by the next deploy. */
const isReadBack = (request) => request.destination === '' && request.cache === 'force-cache';
const askServer = (request) => fetch(request, { cache: isReadBack(request) ? 'force-cache' : 'no-cache' });

/* ---------- code: all of a page load from the server, or all of it from the copy ---------- */
/* Either way the page is handed the file and its type, and none of the server's other headers: above all
   not the one that lets a browser reuse the file (ten minutes on GitHub Pages). The browser has a cache of
   its own in front of this worker, in the page's memory, which reuses a file for that long without asking
   anyone: a tab reloaded with no network after a load that failed half-way was given, from that memory, the
   new scripts that had arrived, and the old ones from the copy. 'no-store' says it outright. */
const codeResponse = (body, type, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': type, 'Cache-Control': 'no-store' } });
const handedOn = async (fresh) => codeResponse(await fresh.blob(), fresh.headers.get('Content-Type'), fresh.status);
async function readCodeCopy() {
  const copy = await (await caches.open(KEPT_FILES)).match(CODE_COPY);
  return new Map(copy ? await copy.json() : []);
}
/* Found by address alone, so that a link with a ?query or a #part still opens the game with no network. */
async function fromCodeCopy(codeCopy, request) {
  const { origin, pathname } = new URL(request.url);
  const file = (await codeCopy).get(origin + pathname);
  return file ? codeResponse(file.text, file.type) : Response.error();
}
/* Only a request that gets no answer at all means the server cannot be reached. A redirect is an answer: it
   goes back to the browser untouched, which then asks for the page where the server sent it. */
async function page({ request }) {
  const fresh = await askServer(request).catch(() => null);
  codeOfThisLoad = fresh ? null : readCodeCopy();
  if (!fresh) return fromCodeCopy(codeOfThisLoad, request);
  return fresh.type === 'opaqueredirect' ? fresh : handedOn(fresh);
}
const code = async ({ request }) =>
  codeOfThisLoad ? fromCodeCopy(codeOfThisLoad, request) : handedOn(await askServer(request));

/* ---------- pictures: an old one beside a new one breaks nothing, so the kept one answers at once ---------- */
/* Asking the server first made every hero and foe wait for an answer each time it was drawn, which on a slow
   connection is a figure that appears in the middle of a fight. The server is asked behind the answer, so a
   picture painted anew shows the time after. That asking goes through the browser's own cache: a picture shown
   again within the ten minutes the host allows costs no request. */
async function picture(event) {
  const kept = await caches.open(KEPT_FILES);
  const copy = await kept.match(event.request);
  const fromServer = fetch(event.request).then((fresh) => {
    if (fresh.ok) event.waitUntil(kept.put(event.request, fresh.clone()));
    return fresh;
  });
  if (!copy) return fromServer;
  event.waitUntil(
    fromServer.catch(() => {
      // The server cannot be reached: the picture stays as it was last seen.
    }),
  );
  return copy;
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
   and a request the page marked as meant for the server itself, whatever this load came from. The page marks
   what it asks to learn whether the server has newer code than it runs, and what it fetches to keep. */
const SERVER_ONLY = 'X-Server-Only';
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isFileOfTheGame = request.method === 'GET' && new URL(request.url).origin === self.location.origin;
  if (isFileOfTheGame && !request.headers.has(SERVER_ONLY)) event.respondWith(answerFor(request)(event));
});
