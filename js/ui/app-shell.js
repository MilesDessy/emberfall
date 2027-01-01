import { installOffer, isIosSafari } from '../install-offer.js';
import { $ } from './dom.js';

/* What makes the page an app: the service worker that lets it open offline, the word that a new version is
   out, and the offer to install it. Everything it says goes into one note on the home screens: a line of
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
const noteEl = Object.assign(document.createElement('div'), { id: 'appnote', className: 'appnote', hidden: true });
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
const installFacts = () => ({
  isInstalled: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  isOfferAnswered,
  canPrompt: heldInstallPrompt !== null,
  isIosSafari: isIosSafari(navigator),
});

const buttonHTML = ([tap, label]) => `<button type="button" class="appnote-btn" data-note="${tap}">${label}</button>`;
function drawNote() {
  const note = NOTES[isNewVersionReady ? 'reload' : installOffer(installFacts())];
  noteEl.hidden = !note;
  noteEl.innerHTML = note
    ? `<span class="appnote-text">${note.text}</span>${Object.entries(note.buttons).map(buttonHTML).join('')}`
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

/* ---------- the service worker (sw.js): the game with no network ---------- */
/* The worker keeps a copy of each file a page asks for, but the first visit loaded its files before there
   was a worker to see them. Asking for them again, now that it is there, is what makes one visit enough to
   play offline. './' is the address the installed app opens. */
function keepFilesLoadedBeforeWorker() {
  const loadedUrls = performance.getEntriesByType('resource').map((entry) => entry.name);
  const ownUrls = ['./', location.href, ...loadedUrls].filter(
    (url) => new URL(url, location.href).origin === location.origin,
  );
  for (const url of new Set(ownUrls))
    fetch(url).catch(() => {
      // Unreachable just now: this file is not held for offline play until a page asks for it again.
    });
}
/* ---------- a new version is out ---------- */
/* A page left open, or an installed app brought back from the background, keeps running the code it loaded.
   The page remembers that code as text and, each time the player comes back to it, asks the server for the
   same files again: a different text is a new version. Text, because every static host can be compared
   that way; an ETag is not there to rely on everywhere. Pictures are not compared: each is asked of the
   server again when it is drawn. There is no version file and no timer. */
const CODE = /(\/|\.html|\.css|\.js)$/;
/* The server's own answer, and not for the worker's copy (see sw.js). 'no-cache' lets the browser send the
   few bytes of a conditional request instead of downloading each file again. */
const ASK_SERVER_ONLY = { cache: 'no-cache', headers: { 'X-Not-For-The-Copy': '1' } };
let codeUrls = [];
let codeAtLoad = null;

const ownUrlsLoaded = () =>
  [location.href, ...performance.getEntriesByType('resource').map((entry) => entry.name)].filter(
    (url) => new URL(url).origin === location.origin,
  );
/* Null for a file the server would not give: an error says nothing about a new version. */
async function codeText(url, fetchOptions) {
  const response = await fetch(url, fetchOptions);
  return response.ok ? response.text() : null;
}
const readCode = (fetchOptions) => Promise.all(codeUrls.map((url) => codeText(url, fetchOptions)));
/* Asked the ordinary way, so the answer is what this page was given: the server's, or the worker's copy
   when the page opened with no network. */
function rememberCodeAtLoad() {
  codeUrls = [...new Set(ownUrlsLoaded().filter((url) => CODE.test(new URL(url).pathname)))];
  codeAtLoad = readCode().catch(() => null);
}
/* The page never reloads by itself, and the note is drawn where a battle hides it: the player finds it on
   the next home screen. */
async function lookForNewerCode() {
  try {
    const [atLoad, onServer] = await Promise.all([codeAtLoad, readCode(ASK_SERVER_ONLY)]);
    if (!atLoad || onServer.every((text, file) => text === null || text === atLoad[file])) return;
    isNewVersionReady = true;
    drawNote();
  } catch {
    // No network: nothing newer can be known. The next return to the page asks again.
  }
}
function startWorker() {
  const workers = navigator.serviceWorker;
  /* No worker in this browser or this window (an old browser, a private window, a page not served over
     https): the game plays as it always did, with a network. */
  if (!workers) return;
  if (!workers.controller) workers.addEventListener('controllerchange', keepFilesLoadedBeforeWorker, { once: true });
  /* After the page has loaded, so that the worker's start does not compete with the first screen and every
     file of that screen is there to be kept. */
  addEventListener('load', () =>
    workers.register('sw.js').catch(() => {
      // The browser refused the worker (storage blocked or full): the game plays on, with a network.
    }),
  );
}

function initAppShell() {
  noteEl.setAttribute('role', 'status');
  $('main').before(noteEl);
  startWorker();
  addEventListener('load', rememberCodeAtLoad);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lookForNewerCode();
  });
  isOfferAnswered = readOfferAnswered();
  noteEl.addEventListener('click', (event) => TAPS[event.target.dataset.note]?.());
  addEventListener('beforeinstallprompt', onInstallPromptReady);
  drawNote();
}
export { initAppShell, lookForNewerCode };
