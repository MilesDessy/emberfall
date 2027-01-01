import { effectURL } from '../art.js';
import { $ } from './dom.js';
import { MOTIONS, POINTS_DEG, RECIPES } from './fx-recipes.js';
import { isMotionReduced, scaled, wait } from './pace.js';

/* Plays the recipes of fx-recipes.js on one layer laid over the battle. Only `transform` and `opacity` are
   ever animated, and a texture's element is gone as soon as its part has played. */
const layer = $('fx');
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
  return { x: left - origin.left + width / 2, y: top - origin.top + height / 2, width, height, turn: place.turn || 0 };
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
function endOf({ on, at = [0.5, 0.5], scale = 1, turn = 0, opacity = 1 }, shot) {
  const box = on ? shot.boxes(on)[0] : shot.box;
  return {
    x: box.x + (at[0] - 0.5 + shot.shiftedBy) * box.width,
    y: box.y + (at[1] - 0.5) * box.height,
    scale,
    turn: turn + shot.box.turn,
    opacity,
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
      turnedDeg = pointsDeg === undefined ? mix(start.turn, end.turn, progress) * 360 : aimedDeg;
    return {
      transform: `translate(${x}px,${y}px) rotate(${turnedDeg}deg) scale(${mix(start.scale, end.scale, progress)})`,
      opacity: opacityAt(part.fade || [0, 0], progress) * mix(start.opacity, end.opacity, progress),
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
  picture.src = effectURL(texture);
  picture.style.cssText = `width:${widthPx}px;height:${heightPx}px;margin:${-heightPx / 2}px 0 0 ${-widthPx / 2}px`;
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
function showPart(part, boxes, element) {
  const targets = spacedOut(boxes(part.over || 'target'), part.most || Infinity),
    copies = part.count || 1;
  let lastStartsMs = 0;
  targets.forEach((box, boxIndex) => {
    for (let copy = 0; copy < copies; copy++) {
      const startsMs = (part.delayMs || 0) + boxIndex * (part.eachMs || 0) + copy * (part.staggerMs || 0);
      showTexture(part, { box, boxes, element, startsMs, shiftedBy: shiftOf(part, copy) });
      lastStartsMs = Math.max(lastStartsMs, startsMs);
    }
  });
  return targets.length ? lastStartsMs + part.ms : 0;
}
/* Plays a recipe on `places`: what each place name of the recipe is on the page, as one element or box or
   a list of them. `places.element` picks the texture of a part that has one for each element. */
function playEffect(name, places) {
  const { parts, landsMs } = RECIPES[name],
    origin = layer.getBoundingClientRect(),
    measured = {},
    boxes = (place) =>
      (measured[place] = measured[place] || [].concat(places[place]).map((thing) => boxIn(origin, thing)));
  const endsMs = Math.max(...parts.map((part) => showPart(part, boxes, places.element)));
  return wait(landsMs === undefined ? endsMs : landsMs);
}
/* Asked for with the battle's other pictures while the player picks a team: an effect is over before a
   texture fetched on its first use would arrive. */
function preloadEffects() {
  const textures = new Set(Object.values(RECIPES).flatMap((recipe) => recipe.parts.flatMap((part) => part.texture)));
  for (const texture of textures) new Image().src = effectURL(texture);
}
/* A number pops on the layer where a blow landed. Numbers that follow on the same place while it still shows
   one would hide each other, so each takes the next of three spots: on the place, then up to either side. */
const NUMBER_SPOTS_PX = [
    [0, 0],
    [-54, -22],
    [54, -22],
  ],
  NUMBER_HEIGHT_IN_BOX = 0.4;
const numbersOn = new WeakMap();
function showNumber(place, { text, colour, caption, isBig }) {
  const box = boxIn(layer.getBoundingClientRect(), place),
    shown = numbersOn.get(place) || { showing: 0, sinceEmpty: 0 },
    [shiftX, shiftY] = NUMBER_SPOTS_PX[shown.sinceEmpty % NUMBER_SPOTS_PX.length],
    number = document.createElement('div');
  numbersOn.set(place, { showing: shown.showing + 1, sinceEmpty: shown.sinceEmpty + 1 });
  number.className = isBig ? 'fl big' : 'fl';
  number.textContent = text;
  number.style.cssText = `color:${colour};left:${box.x + shiftX}px;top:${box.y + (NUMBER_HEIGHT_IN_BOX - 0.5) * box.height + shiftY}px`;
  if (caption) number.appendChild(document.createElement('small')).textContent = caption;
  layer.appendChild(number);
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
export { playEffect, playMotion, preloadEffects, showNumber };
