import { installOffer, isIosSafari } from '../install-offer.js';
import { everyPicture } from '../art.js';
import { $ } from './dom.js';
import { everyEffectPicture } from './fx.js';
import { wait } from './pace.js';

/* What makes the page an app: the copy of the game that lets it open with no network, the word that a new
   version is out, and the offer to install it. Everything it says goes into one note on the home screens: a line of
   text with up to two buttons. The note sits inside #home, which a battle hides, so nothing said here can
   interrupt a fight. */

/* Kept under its own key, not in the save: it says something about this browser, not about the player's
   progress, and the save's format is a contract that a new field would change. */
const OFFER_ANSWERED_KEY = 'emberfall-install-offer-answered';
const NOTES = {
  reload: { text: 'A new version of Emberfall is ready.', buttons: { reload: 'Reload' } },
  prompt: { text: 'Play Emberfall as an app, offline too.', buttons: { install: 'Install', dismiss: 'No thanks' } },
  iosHint: { text: 'To install Emberfall: tap Share, then Add to Home Screen.', buttons: { dismiss: 'Got it' } },
};
/* Made here and not written in index.html: for ten minutes after a deploy a browser can hold the old page
   beside the new scripts, and a script must not count on an element only the new page has. */
const noteEl = Object.assign(document.createElement('div'), {
  id: 'appnote',
  className: 'appnote panel',
  hidden: true,
});
let heldInstallPrompt = null;
let isOfferAnswered = false;
let isNewVersionReady = false;

function readOfferAnswered() {
  try {
    return localStorage.getItem(OFFER_ANSWERED_KEY) !== null;
  } catch {
    // Storage blocked: an answer could not be kept, and the offer would come back on every visit. Not made.
    return true;
  }
}
const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installFacts = () => ({
  isInstalled: isInstalled(),
  isOfferAnswered,
  canPrompt: heldInstallPrompt !== null,
  isIosSafari: isIosSafari(navigator),
});

/* Brass for the thing to do, iron for turning it down: the theme's two plates (css/game.css). */
const PLATES = { reload: 'btn', install: 'btn', dismiss: 'btn alt' };
const buttonHTML = ([tap, label]) =>
  `<button type="button" class="${PLATES[tap]}" data-note="${tap}">${label}</button>`;
function drawNote() {
  const note = NOTES[isNewVersionReady ? 'reload' : installOffer(installFacts())];
  noteEl.hidden = !note;
  noteEl.innerHTML = note
    ? `<span class="appnote-text">${note.text}</span><span class="appnote-plates">${Object.entries(note.buttons).map(buttonHTML).join('')}</span>`
    : '';
}
function showNewVersion() {
  isNewVersionReady = true;
  drawNote();
}

/* Installed or turned down, the offer has had its answer and is not made again; the browser's own menu
   still installs the game. */
function answerOffer() {
  isOfferAnswered = true;
  try {
    localStorage.setItem(OFFER_ANSWERED_KEY, '1');
  } catch {
    // Storage full: the answer holds until the page is closed, and the offer comes back on the next visit.
  }
  drawNote();
}
function openInstallDialog() {
  heldInstallPrompt.prompt();
  answerOffer();
}
/* Chromium sends this when the game can be installed. The event is the only way to open the browser's
   install dialog, and only from a tap, so it is kept until the player asks; preventDefault stops Android
   from showing its own banner over the game as well. */
function onInstallPromptReady(event) {
  event.preventDefault();
  heldInstallPrompt = event;
  drawNote();
}
/* The page never reloads by itself: the player may be reading a card or about to start a battle. */
const TAPS = { reload: () => location.reload(), install: openInstallDialog, dismiss: answerOffer };

/* ---------- the code this page runs ---------- */
/* Read twice as text: as this page was given it, and as the server has it now. The two readings say whether
   a new version is out, and whether what the server has is what this page runs and so may be kept. */
const CODE = /(\/|\.html|\.css|\.js)$/;
/* The server's own answer, whatever the worker would say (see sw.js). 'no-cache' lets the browser send the
   few bytes of a conditional request instead of downloading each file again. */
const ASK_SERVER_ONLY = { cache: 'no-cache', headers: { 'X-Server-Only': '1' } };
let codeUrls = [];
let codeAtLoad = null;

/* Without its ?query and #part: a file is the same file however the link to it was written. */
const addressOf = (url) => new URL(url, location.href).origin + new URL(url, location.href).pathname;
const isCode = (url) => CODE.test(new URL(url).pathname);
const ownUrlsLoaded = () =>
  [location.href, ...performance.getEntriesByType('resource').map((entry) => entry.name)]
    .filter((url) => new URL(url).origin === location.origin)
    .map(addressOf);
/* Null for a file the server would not give. */
async function codeFile(url, fetchOptions) {
  const response = await fetch(url, fetchOptions);
  return response.ok ? { type: response.headers.get('Content-Type'), text: await response.text() } : null;
}
const readCode = (fetchOptions) => Promise.all(codeUrls.map((url) => codeFile(url, fetchOptions)));
const isSameText = (file, other) => Boolean(file && other) && file.text === other.text;
/* The very files this page was given, read back and not asked for again: the browser kept each one as it
   fetched it for this load, and 'force-cache' returns that. Asking the server again would be answered by
   the next deploy if one had landed since the scripts were fetched. A page opened with no network gets the
   copy's files here, as it did when it loaded (see sw.js). './' is the address the installed app opens. */
const AS_THIS_LOAD_WAS_GIVEN = { cache: 'force-cache' };
function rememberCodeAtLoad() {
  codeUrls = [...new Set([addressOf('./'), ...ownUrlsLoaded()].filter(isCode))];
  codeAtLoad = readCode(AS_THIS_LOAD_WAS_GIVEN).catch(() => null);
}

/* ---------- this page's code and the server's, compared ---------- */
/* The same two names as in sw.js, which reads what is written here. */
const KEPT_FILES = 'emberfall-files';
const CODE_COPY = 'code-copy';
let comparedAtLoad = null;
let hasTakenCodeCopy = false;

/* The copy of the code the game opens from with no network (see sw.js). It is taken by the page, not by the
   worker as files go by: this page has started, so the code it was given is one whole version. It is one
   entry written by one put, so it is this page's code or still the copy before. A browser with no worker
   has nothing to read it. */
async function takeCodeCopy(onServer) {
  if (hasTakenCodeCopy || !navigator.serviceWorker) return;
  const codeCopy = codeUrls.map((url, index) => [url, onServer[index]]);
  await (await caches.open(KEPT_FILES)).put(CODE_COPY, new Response(JSON.stringify(codeCopy)));
  hasTakenCodeCopy = true;
}
/* Once the page has loaded, and each time the player comes back to it, the server is asked for the files
   this page was given. Text is compared, because every static host can be compared that way; an ETag is
   not there to rely on everywhere. There is no version file and no timer.
   - Every file is still the text this page runs: the copy may be taken. A deploy that landed since this
     page fetched its scripts, or lands during the reading, is thus never kept, neither half nor under this
     page's list of files.
   - A file differs: a new version is out. A page left open, or an installed app brought back from the
     background, keeps running the code it loaded; the page never reloads by itself, and the note is drawn
     where a battle hides it, so the player finds it on the next home screen.
   - A file the server will not give says nothing, and no copy is taken from a reading with a hole in it.
   Asking again on every return is also what gets the copy taken when the first asking failed: on a poor
   connection one request in twenty lost at load would otherwise cost the copy until the next visit. */
async function compareWithServer() {
  try {
    const [atLoad, onServer] = await Promise.all([codeAtLoad, readCode(ASK_SERVER_ONLY)]);
    if (!atLoad) return;
    const isAsGiven = (file, index) => isSameText(file, atLoad[index]);
    if (onServer.every(isAsGiven)) await takeCodeCopy(onServer);
    else if (onServer.some((file, index) => file && !isAsGiven(file, index))) showNewVersion();
  } catch {
    // No network, or no room: nothing newer can be known and the copy stays the one before. The next
    // return to the page asks again.
  }
}

/* ---------- the service worker (sw.js): the game with no network ---------- */
/* The worker keeps each picture as it is asked for, but the first visit asked for its pictures before there
   was a worker to see them. Asking again, now that it is there, is what makes one visit enough. */
function keepPicturesLoadedBeforeWorker() {
  for (const url of new Set(ownUrlsLoaded().filter((loaded) => !isCode(loaded))))
    fetch(url).catch(() => {
      // Unreachable just now: this picture is not held for offline play until a page asks for it again.
    });
}
/* ---------- every picture, fetched ahead ---------- */
/* The worker keeps a picture when it is shown, so a game that kept only those would draw a hero or a foe late
   the first time it is met, and not at all with no network. The page puts the rest (two megabytes in all)
   into the same store itself: one picture at a time with a pause between, so that it never takes the
   connection from the game; not during a battle, which fetches its own (enterBattle in screens.js), and not
   while the page is out of sight. What the store already holds is not asked for again, so a later visit
   costs nothing. */
const PAUSE_BETWEEN_PICTURES_MS = 200;
const QUIET_PAGE_CHECK_MS = 1000;
let everyPictureKept = null;

const isQuietPage = () => !document.hidden && !$('home').hidden;
async function keepEveryPicture() {
  const kept = await caches.open(KEPT_FILES);
  for (const url of [...everyPicture(), ...everyEffectPicture()]) {
    if (await kept.match(url)) continue;
    while (!isQuietPage()) await wait(QUIET_PAGE_CHECK_MS);
    await kept.add(url).catch(() => {
      // Unreachable just now: the picture is asked for again the next time the game is opened.
    });
    await wait(PAUSE_BETWEEN_PICTURES_MS);
  }
}
function startWorker(workers) {
  if (!workers.controller) workers.addEventListener('controllerchange', keepPicturesLoadedBeforeWorker, { once: true });
  workers.register('sw.js').catch(() => {
    // The browser refused the worker (storage blocked or full): the game plays on, with a network.
  });
  comparedAtLoad = compareWithServer();
  everyPictureKept = keepEveryPicture().catch(() => {
    // The browser will not open its store (blocked, or full): the game keeps what it can as it is shown.
  });
}
/* After the page has loaded, so that none of this competes with the first screen, and every file of that
   screen has been asked for and can be listed. */
function onPageLoaded() {
  rememberCodeAtLoad();
  /* No worker in this browser or this window (an old browser, a private window, a page not served over
     https): the game plays as it always did, with a network. */
  if (navigator.serviceWorker) startWorker(navigator.serviceWorker);
}

function initAppShell() {
  noteEl.setAttribute('role', 'status');
  $('main').before(noteEl);
  addEventListener('load', onPageLoaded);
  /* A finger held on a picture is a slow tap, not a wish to download it. Safari on iPhone has no such event: there
     -webkit-touch-callout in css/game.css does it. */
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) compareWithServer();
  });
  isOfferAnswered = readOfferAnswered();
  noteEl.addEventListener('click', (event) => TAPS[event.target.dataset.note]?.());
  addEventListener('beforeinstallprompt', onInstallPromptReady);
  drawNote();
}
export { compareWithServer, comparedAtLoad, everyPictureKept, initAppShell };
