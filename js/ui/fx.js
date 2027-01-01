import { $ } from './dom.js';
import { MOTIONS, POINTS_DEG, RECIPES, everyTexture, texturesFor } from './fx-recipes.js';
import { isMotionReduced, scaled, wait } from './pace.js';

/* Plays the recipes of fx-recipes.js on a layer laid over the battle. Only `transform` and `opacity` are ever
   animated, and a texture's element is gone as soon as its part has played.

   The module brings what it draws on, two layers and its stylesheet, and index.html names neither: a copy of
   the page that a phone still holds from before the effects existed plays them all the same. The textures'
   layer blends with what is under it; the numbers have their own, or they would be blended away too. */
/* What keeps a layer, a texture or a number out of the page's flow and out of the finger's way is written on
   the element itself. If css/fx.css is lost on the way, the effects are plainer; they do not land between
   the stage and the board and push the battle about. */
const OUT_OF_THE_FLOW = 'position:absolute;pointer-events:none;';
function addLayer(id) {
  const added = document.createElement('div');
  added.id = id;
  added.setAttribute('aria-hidden', 'true');
  added.style.cssText = `${OUT_OF_THE_FLOW}left:0;top:0;right:0;bottom:0;overflow:hidden`;
  return $('app').appendChild(added);
}
const layer = addLayer('fx'),
  numbersLayer = addLayer('fx-numbers'),
  stylesheet = document.createElement('link');
stylesheet.rel = 'stylesheet';
stylesheet.href = 'css/fx.css';
document.head.appendChild(stylesheet);
const textureURL = (texture) => `art/effects/${texture}.webp`;
/* A path is drawn as this many straight steps: enough for an arc to look round. */
const PATH_STEPS = 8;
/* Beyond this many textures at once a phone starts dropping frames; the ones past it are not drawn. */
const MOST_TEXTURES_AT_ONCE = 24;
let texturesShown = 0;

const mix = (from, to, progress) => from + (to - from) * progress;
/* A box as the layer sees it: its centre, its size and how far round it is turned. A place is an element
   of the page, or a box in the window's coordinates for what has no element of its own (a cell, a row). */
function boxIn(origin, place) {
  const { left, top, width, height } = place.getBoundingClientRect ? place.getBoundingClientRect() : place;
  return {
    x: left - origin.left + width / 2,
    y: top - origin.top + height / 2,
    width,
    height,
    turns: place.turns || 0,
  };
}
/* `most` of the things, evenly picked, so that the same ones are kept by every part of a recipe. */
function spacedOut(things, most) {
  if (things.length <= most) return things;
  return Array.from({ length: most }, (_, k) => things[Math.floor((k * things.length) / most)]);
}
function sizePx({ size }, box) {
  if (Array.isArray(size)) return [size[0] * box.width, size[1] * box.height];
  const side = size * Math.min(box.width, box.height);
  return [side, side];
}
/* Where one end of a part's path is, and how the texture is held there. */
function endOf({ on, at = [0.5, 0.5], scale = 1, turns = 0 } = {}, shot) {
  const box = on ? shot.boxesOf(on)[0] : shot.box;
  return {
    x: box.x + (at[0] - 0.5 + shot.shiftedBy) * box.width,
    y: box.y + (at[1] - 0.5) * box.height,
    scale,
    turns: turns + shot.box.turns,
  };
}
/* The point a quadratic curve from `start` to `end` passes nearest to: off to one side of their middle. */
function bendPoint(start, end, bend) {
  return { x: (start.x + end.x) / 2 - (end.y - start.y) * bend, y: (start.y + end.y) / 2 + (end.x - start.x) * bend };
}
function pointOnCurve(start, control, end, progress) {
  const fromStart = mix(start, control, progress),
    toEnd = mix(control, end, progress);
  return mix(fromStart, toEnd, progress);
}
function opacityAt([fadeIn, fadeOut], progress) {
  const appearing = fadeIn ? progress / fadeIn : 1,
    vanishing = fadeOut ? (1 - progress) / fadeOut : 1;
  return Math.max(0, Math.min(1, appearing, vanishing));
}
function keyframes(part, texture, shot) {
  const start = endOf(part.from, shot),
    end = endOf(part.to, shot),
    control = bendPoint(start, end, part.bend || 0),
    pointsDeg = part.aim ? POINTS_DEG[texture] : undefined,
    aimedDeg = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI - pointsDeg;
  return Array.from({ length: PATH_STEPS + 1 }, (_, step) => {
    const progress = step / PATH_STEPS,
      x = pointOnCurve(start.x, control.x, end.x, progress),
      y = pointOnCurve(start.y, control.y, end.y, progress),
      turnedDeg = pointsDeg === undefined ? mix(start.turns, end.turns, progress) * 360 : aimedDeg;
    return {
      transform: `translate(${x}px,${y}px) rotate(${turnedDeg}deg) scale(${mix(start.scale, end.scale, progress)})`,
      opacity: opacityAt(part.fade || [0, 0], progress),
    };
  });
}
function showTexture(part, shot) {
  if (isMotionReduced() || texturesShown >= MOST_TEXTURES_AT_ONCE) return;
  const texture = Array.isArray(part.texture) ? part.texture[shot.element] : part.texture,
    [widthPx, heightPx] = sizePx(part, shot.box),
    picture = document.createElement('img');
  picture.className = part.soft ? `fx soft-${part.soft}` : 'fx';
  picture.alt = '';
  picture.src = textureURL(texture);
  picture.style.cssText = `${OUT_OF_THE_FLOW}left:0;top:0;width:${widthPx}px;height:${heightPx}px;margin:${-heightPx / 2}px 0 0 ${-widthPx / 2}px`;
  layer.appendChild(picture);
  texturesShown++;
  picture.animate(keyframes(part, texture, shot), {
    duration: scaled(part.ms),
    delay: scaled(shot.startsMs),
    easing: part.ease || 'ease-out',
    fill: 'forwards',
  });
  wait(shot.startsMs + part.ms).then(() => {
    picture.remove();
    texturesShown--;
  });
}
/* A copy's place among its `count` fellows, in box widths. The copies are not laid out in the order they
   appear, so that a rain does not sweep from one side to the other. */
function shiftOf({ count = 1, spread = [0, 0] }, copy) {
  return count > 1 ? mix(spread[0], spread[1], ((copy * 7 + 3) % count) / (count - 1)) : 0;
}
/* Shows one part on every thing of its place, and returns when the last of them ends. */
function showPart(part, boxesOf, element) {
  const targets = spacedOut(boxesOf(part.over || 'target'), part.most || Infinity),
    copies = part.count || 1;
  let lastStartsMs = 0;
  targets.forEach((box, boxIndex) => {
    for (let copy = 0; copy < copies; copy++) {
      const startsMs = (part.delayMs || 0) + boxIndex * (part.eachMs || 0) + copy * (part.staggerMs || 0);
      showTexture(part, { box, boxesOf, element, startsMs, shiftedBy: shiftOf(part, copy) });
      lastStartsMs = Math.max(lastStartsMs, startsMs);
    }
  });
  return targets.length ? lastStartsMs + part.ms : 0;
}
/* Plays a recipe on `places`: what each place name of the recipe is on the page, as one element or box or
   a list of them. `places.element` picks the texture of a part that has one for each element. */
/* A table from before an effect existed, which a phone can hold for a few minutes after a deploy, has no recipe
   for it: the effect is then not played, and the battle goes on. */
const NO_EFFECT = { parts: [], landsMs: 0 };
function playEffect(name, places) {
  const { parts, landsMs } = RECIPES[name] || NO_EFFECT,
    origin = layer.getBoundingClientRect(),
    measured = {},
    boxesOf = (place) =>
      (measured[place] = measured[place] || [].concat(places[place]).map((thing) => boxIn(origin, thing)));
  const endsMs = Math.max(...parts.map((part) => showPart(part, boxesOf, places.element)));
  return wait(landsMs === undefined ? endsMs : landsMs);
}
/* Asked for with the battle's other pictures while the player picks a team: an effect is over before a
   texture fetched on its first use would arrive. Only what that battle can play is asked for: the specials
   of the heroes who could be taken, and the moves of the foes ahead. */
function preloadEffects(skills, moves) {
  for (const texture of texturesFor(skills, moves)) new Image().src = textureURL(texture);
}
const everyEffectPicture = () => everyTexture().map(textureURL);
/* A number pops where a blow landed. Numbers that follow on the same place while it still shows one would hide
   each other, so each takes the next of three spots: on the place, then up to one side and to the other. A
   spot that would leave the screen is taken on the opposite side. */
const NUMBER_SPOTS_PX = [
    [0, 0],
    [-54, -22],
    [54, -22],
  ],
  NUMBER_HEIGHT_IN_BOX = 0.4,
  NUMBER_HALF_WIDTH_PX = 46;
const numbersOn = new WeakMap();
function showNumber(place, { text, colour, caption, isBig }) {
  const onto = numbersLayer.getBoundingClientRect(),
    box = boxIn(onto, place),
    shown = numbersOn.get(place) || { showing: 0, sinceEmpty: 0 },
    [shiftX, shiftY] = NUMBER_SPOTS_PX[shown.sinceEmpty % NUMBER_SPOTS_PX.length],
    isOnScreen = box.x + shiftX > NUMBER_HALF_WIDTH_PX && box.x + shiftX < onto.width - NUMBER_HALF_WIDTH_PX,
    leftPx = box.x + (isOnScreen ? shiftX : -shiftX),
    topPx = box.y + (NUMBER_HEIGHT_IN_BOX - 0.5) * box.height + shiftY,
    number = document.createElement('div');
  numbersOn.set(place, { showing: shown.showing + 1, sinceEmpty: shown.sinceEmpty + 1 });
  number.className = isBig ? 'fx-number big' : 'fx-number';
  number.textContent = text;
  number.style.cssText = `${OUT_OF_THE_FLOW}color:${colour};left:${leftPx}px;top:${topPx}px`;
  if (caption) number.appendChild(document.createElement('small')).textContent = caption;
  numbersLayer.appendChild(number);
  playMotion(number, 'number').then(() => {
    const { showing, sinceEmpty } = numbersOn.get(place);
    number.remove();
    numbersOn.set(place, { showing: showing - 1, sinceEmpty: showing > 1 ? sinceEmpty : 0 });
  });
}
function playMotion(el, name) {
  const { ms, frames, holds } = MOTIONS[name];
  if (!isMotionReduced())
    el.animate(frames, { duration: scaled(ms), easing: 'ease-out', fill: holds ? 'forwards' : 'none' });
  return wait(ms);
}
export { everyEffectPicture, playEffect, playMotion, preloadEffects, showNumber };
