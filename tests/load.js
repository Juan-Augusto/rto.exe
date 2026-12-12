// Loads the browser-style game scripts (plain `window.H` namespace) into a fresh vm context.
// Nothing in js/house is modified; the tests only get a `window` stub and a seeded Math.random.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadHouse(files = ['js/house/map.js', 'js/house/demon.js', 'js/house/hide.js'], { seed = 12345 } = {}) {
  const sandbox = { window: {}, URLSearchParams };
  const ctx = vm.createContext(sandbox);
  // deterministic RNG so patrol / search randomness does not make tests flaky
  vm.runInContext(
    `let s = ${seed}; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };`,
    ctx
  );
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return sandbox.window.H;
}

module.exports = { loadHouse };
