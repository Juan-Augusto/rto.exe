'use strict';
/* Game state (S), its constructors, and the small mutators the rest of the game calls. */

let S = null, dirty = true, uid = 1, lastTs = 0;

function fresh() {
  return {
    day: 1, t: 0, now: 0, P: 65,
    tab: 'code', salt: 3, saltUntil: 0,
    duckLeft: 1, duckArmed: false,
    coffeeUntil: 0, crashUntil: 0,
    hpUntil: 0, hpCD: 0,
    scares: [], nextScare: 14, nextPing: 4,
    pings: [], leads: [], listings: [],
    apply: null, call: null,
    target: '', typed: '', review: null,
    paused: true, over: false,
    log: [], tickets: 0
  };
}

/* lead stages that still occupy a pipeline slot */
const ACTIVE = ['applied', 'screen', 'techwait', 'tech', 'offer'];

/* scare aggression 0..1: grows with the day and time into the day */
const aggr = () => clamp(.1 + (S.day - 1) * .13 + S.t / DAY_LEN * .1, 0, 1);
const coffeeOn = () => S.now < S.coffeeUntil;

function startGame() {
  S = fresh();
  S.paused = false;
  $('#deskfx').innerHTML = '';
  $('#overlay').hidden = true;
  $('#call').hidden = true;
  for (let i = 0; i < 3; i++) S.listings.push(newListing());
  newTarget();
  newReview();
  setTab('code');
  drone(.02);
  log('HR: "In-person attendance becomes mandatory Monday."');
  render();
}

/* pick a company not already listed or in the active pipeline */
function newListing() {
  const used = S.listings.map(l => l.name).concat(S.leads.filter(l => ACTIVE.includes(l.stage)).map(l => l.name));
  let pool = COMPANIES.filter(c => !used.includes(c));
  if (!pool.length) pool = COMPANIES;
  return {
    id: uid++,
    name: pick(pool),
    role: pick(ROLES),
    pay: 90 + Math.floor(Math.random() * 9) * 10
  };
}

function newTarget() {
  S.target = pick(SNIPPETS);
  $('#typed').value = '';
  updateTarget();
}

function newReview() {
  S.review = pick(REVIEWS);
  dirty = true;
}

/* keep the 6 newest demon-log lines */
function log(t) {
  S.log.unshift(t);
  S.log.length = Math.min(S.log.length, 6);
  dirty = true;
}

function toast(t, cls = '') {
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = t;
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), 3300);
}

function gain(x) {
  if (coffeeOn()) x *= 1.4;
  S.P = Math.min(100, S.P + x);
  toast('+' + x.toFixed(0) + ' productivity', 'good');
}

function damage(x) {
  S.P -= x;
  toast('−' + x.toFixed(0) + ' productivity', 'bad');
  beep(120, .2, 'square');
}

function removeScare(sc) {
  S.scares = S.scares.filter(x => x !== sc);
  if (sc.el) sc.el.remove();
  dirty = true;
}

function clearFx() {
  S.scares.forEach(s => s.el && s.el.remove());
  S.scares = [];
}
