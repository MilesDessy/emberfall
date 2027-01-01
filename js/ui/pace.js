/* ---------- pacing ---------- */
let speed = 1;
function setSpeed(newSpeed) {
  speed = newSpeed;
}
const scaled = (ms) => ms * speed;
const wait = (ms) => new Promise((done) => setTimeout(done, scaled(ms)));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const isMotionReduced = () => reducedMotion.matches;
export { isMotionReduced, scaled, setSpeed, wait };
