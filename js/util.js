const $ = (id) => document.getElementById(id);
let SPEED = 1;
function setSpeed(v) {
  SPEED = v;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * SPEED));
const rnd = (n) => (Math.random() * n) | 0;
export { $, SPEED, rnd, setSpeed, sleep };
