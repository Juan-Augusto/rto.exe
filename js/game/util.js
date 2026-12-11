'use strict';
/*
 * Shared helpers + iframe bridge. Loaded first.
 * Classic script: top-level const/let/function names are globals shared by all js/game/*.js files.
 */
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DAY_LEN = 150, LAST_DAY = 7;

/*
 * embed mode: running inside house.html on the office PC.
 * The 3D house pauses/unpauses us and hears about scares + the win.
 */
const EMBED = new URLSearchParams(location.search).has('embed');
let HOLD = EMBED;
const post = m => {
  if (EMBED) {
    try { parent.postMessage(Object.assign({ rto: 1 }, m), '*'); } catch (e) {}
  }
};

if (EMBED) {
  addEventListener('message', e => {
    const m = e.data;
    if (m && m.rto && m.type === 'pause') HOLD = !!m.v;
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') post({ type: 'stand' });
    // the 3D page's dev menu keys never reach it while this frame has focus: forward them
    // (backquote only outside text fields, it can appear in code snippets)
    if (e.code === 'F2') {
      e.preventDefault();
      post({ type: 'menu' });
    } else if (e.code === 'Backquote' && !/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) {
      e.preventDefault();
      post({ type: 'menu' });
    }
  });
}
