/* Which offer to install the game the page makes, decided from facts the page reads off the browser. It has
   no page and no storage of its own, so that Node can test every case: no phone's install prompt can be
   driven by a test. */

/* Only Safari is told "Share, then Add to Home Screen": the other browsers of an iPhone keep that command
   somewhere else, or (before iOS 16.4, and in an app's built-in browser) do not have it at all. */
const OTHER_IOS_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|GSA|DuckDuckGo/;
/* An iPad asks for desktop sites and so calls itself a Mac; only its touch screen tells the two apart. */
const isIosDevice = ({ userAgent, maxTouchPoints }) =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
const isIosSafari = (browser) =>
  isIosDevice(browser) && /Safari\//.test(browser.userAgent) && !OTHER_IOS_BROWSER.test(browser.userAgent);

/* 'prompt': the browser handed the page its install prompt (Chromium), so a button can open it.
   'iosHint': Safari on iOS installs from its own Share menu only, so the page can only say where.
   null: already installed, already answered, or a browser that offers the page no way in. */
function installOffer(facts) {
  if (facts.isInstalled || facts.isOfferAnswered) return null;
  if (facts.canPrompt) return 'prompt';
  return facts.isIosSafari ? 'iosHint' : null;
}
export { installOffer, isIosSafari };
