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

/* ---------- a new version is out ---------- */
/* A page left open, or an installed app brought back from the background, keeps running the code it loaded.
   Each time the player comes back to it, the server is asked for the same files: a different text is a new
   version. Text, because every static host can be compared that way; an ETag is not there to rely on
   everywhere. A file the server will not give says nothing. Pictures are not compared: each is asked of the
   server again when it is drawn. There is no version file and no timer. The page never reloads by itself,
   and the note is drawn where a battle hides it: the player finds it on the next home screen. */
async function lookForNewerCode() {
  try {
    const [atLoad, onServer] = await Promise.all([codeAtLoad, readCode(ASK_SERVER_ONLY)]);
    if (!atLoad || onServer.every((file, index) => !file || isSameText(file, atLoad[index]))) return;
    isNewVersionReady = true;
    drawNote();
  } catch {
    // No network: nothing newer can be known. The next return to the page asks again.
  }
}

/* ---------- the service worker (sw.js): the game with no network ---------- */
/* The same two names as in sw.js, which reads what is written here. */
const KEPT_FILES = 'emberfall-files';
const CODE_COPY = 'code-copy';
let codeCopyTaken = null;

/* The copy of the code is taken by the page, not by the worker as files go by: this page has started, so
   the code it was given is one whole version. The server is read once more and the copy is taken only if
   every file is still the text this page was given: a deploy that landed since this page fetched its
   scripts, or lands during the reading, is thus not kept, neither half nor under this page's list of files.
   The copy is one entry written by one put, so it is this page's code or still the one before. */
async function keepCodeForOffline() {
  try {
    const [atLoad, onServer] = [await codeAtLoad, await readCode(ASK_SERVER_ONLY)];
    if (!atLoad || !onServer.every((file, index) => isSameText(file, atLoad[index]))) return;
    const codeCopy = codeUrls.map((url, index) => [url, onServer[index]]);
    await (await caches.open(KEPT_FILES)).put(CODE_COPY, new Response(JSON.stringify(codeCopy)));
  } catch {
    // No network, or no room: the copy stays the one before.
  }
}
/* The worker keeps each picture as it is asked for, but the first visit asked for its pictures before there
   was a worker to see them. Asking again, now that it is there, is what makes one visit enough. */
function keepPicturesLoadedBeforeWorker() {
  for (const url of new Set(ownUrlsLoaded().filter((loaded) => !isCode(loaded))))
    fetch(url).catch(() => {
      // Unreachable just now: this picture is not held for offline play until a page asks for it again.
    });
}
/* ---------- every picture, for the game that is installed ---------- */
/* The worker keeps a picture when it is fetched, so a game that only kept what it had shown would open a
   chapter not yet reached on blank boxes with no network. A game installed as an app fetches the rest
   ahead: one picture at a time with a pause between, so that it never takes the connection from the game;
   not during a battle, and not while the page is out of sight. A game in a browser tab does not: that is
   over two megabytes for someone who may only have looked. What the worker already holds is not asked for
   again, so a later launch costs nothing. */
const PAUSE_BETWEEN_PICTURES_MS = 200;
const QUIET_PAGE_CHECK_MS = 1000;
let everyPictureKept = null;

const isQuietPage = () => !document.hidden && !$('home').hidden && navigator.serviceWorker.controller !== null;
async function keepEveryPicture() {
  const kept = await caches.open(KEPT_FILES);
  for (const url of [...everyPicture(), ...everyEffectPicture()]) {
    if (await kept.match(url)) continue;
    while (!isQuietPage()) await wait(QUIET_PAGE_CHECK_MS);
    await fetch(url).catch(() => {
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
  codeCopyTaken = keepCodeForOffline();
  everyPictureKept = isInstalled()
    ? keepEveryPicture().catch(() => {
        // The browser will not open its store (blocked, or full): the game keeps what it can as it is shown.
      })
    : Promise.resolve();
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
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lookForNewerCode();
  });
  isOfferAnswered = readOfferAnswered();
  noteEl.addEventListener('click', (event) => TAPS[event.target.dataset.note]?.());
  addEventListener('beforeinstallprompt', onInstallPromptReady);
  drawNote();
}
export { codeCopyTaken, everyPictureKept, initAppShell, lookForNewerCode };
