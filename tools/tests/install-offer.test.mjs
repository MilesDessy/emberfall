// Which offer to install the game the page makes, from what the browser says about itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installOffer, isIosSafari } from '../../js/install-offer.js';

const IN_A_TAB = { isInstalled: false, isOfferAnswered: false, canPrompt: false, isIosSafari: false };
const CAN_PROMPT = { ...IN_A_TAB, canPrompt: true };
const ON_IOS_SAFARI = { ...IN_A_TAB, isIosSafari: true };

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const SAFARI_ON_IPHONE = { userAgent: `${IPHONE} Version/17.5 Mobile/15E148 Safari/604.1`, maxTouchPoints: 5 };
const CHROME_ON_IPHONE = { userAgent: `${IPHONE} CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1`, maxTouchPoints: 5 };
const FIREFOX_ON_IPHONE = { userAgent: `${IPHONE} FxiOS/127.0 Mobile/15E148 Safari/605.1.15`, maxTouchPoints: 5 };
const EDGE_ON_IPHONE = {
  userAgent: `${IPHONE} Version/17.0 EdgiOS/126.0.2592.56 Mobile/15E148 Safari/604.1`,
  maxTouchPoints: 5,
};
const GOOGLE_APP_ON_IPHONE = { userAgent: `${IPHONE} GSA/322.0.642804007 Mobile/15E148 Safari/604.1`, maxTouchPoints: 5 };
const DUCKDUCKGO_ON_IPHONE = {
  userAgent: `${IPHONE} Version/17.5 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15`,
  maxTouchPoints: 5,
};
const APP_WEBVIEW_ON_IPHONE = { userAgent: `${IPHONE} Mobile/15E148 [FBAN/FBIOS;FBAV/470.0]`, maxTouchPoints: 5 };
const SAFARI_ON_IPAD = { userAgent: `${MAC} Version/17.5 Safari/605.1.15`, maxTouchPoints: 5 };
const SAFARI_ON_MAC = { userAgent: `${MAC} Version/17.5 Safari/605.1.15`, maxTouchPoints: 0 };
const CHROME_ON_ANDROID = {
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  maxTouchPoints: 5,
};

test('a browser that can show its own install prompt gets the install button', () => {
  assert.equal(installOffer(CAN_PROMPT), 'prompt');
});

test('Safari on an iPhone or iPad, which has no prompt, gets the hint instead', () => {
  assert.equal(installOffer(ON_IOS_SAFARI), 'iosHint');
});

test('a browser that can do neither is offered nothing', () => {
  assert.equal(installOffer(IN_A_TAB), null);
});

test('the game already running as an installed app offers nothing', () => {
  assert.equal(installOffer({ ...CAN_PROMPT, isInstalled: true }), null);
  assert.equal(installOffer({ ...ON_IOS_SAFARI, isInstalled: true }), null);
});

test('an offer the player has answered is not made again', () => {
  assert.equal(installOffer({ ...CAN_PROMPT, isOfferAnswered: true }), null);
  assert.equal(installOffer({ ...ON_IOS_SAFARI, isOfferAnswered: true }), null);
});

test('the hint is for Safari on an iPhone, and on an iPad although it calls itself a Mac', () => {
  assert.equal(isIosSafari(SAFARI_ON_IPHONE), true);
  assert.equal(isIosSafari(SAFARI_ON_IPAD), true);
});

test('a real Mac, an Android phone and the other browsers of an iPhone do not get the hint', () => {
  const others = [
    SAFARI_ON_MAC,
    CHROME_ON_ANDROID,
    CHROME_ON_IPHONE,
    FIREFOX_ON_IPHONE,
    EDGE_ON_IPHONE,
    GOOGLE_APP_ON_IPHONE,
    DUCKDUCKGO_ON_IPHONE,
    APP_WEBVIEW_ON_IPHONE,
  ];
  for (const browser of others) assert.equal(isIosSafari(browser), false, browser.userAgent);
});
