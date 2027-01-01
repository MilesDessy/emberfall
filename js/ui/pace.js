/* ---------- pacing ---------- */
let speed = 1;
function setSpeed(newSpeed) {
  speed = newSpeed;
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms * speed));
export { setSpeed, wait };
