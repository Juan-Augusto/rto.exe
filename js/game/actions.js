'use strict';
/* Player actions (button clicks routed through act()) and scare spawning. */

function setTab(t) {
  S.tab = t;
  document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== 'v-' + t);
  dirty = true;
  render();
  if (t === 'code') $('#typed').focus();
}

/* dispatch on data-act; arg/arg2 come from data-arg / data-arg2 */
function act(a, arg, arg2) {
  if (!S && a !== 'start') return;
  switch (a) {
    case 'start':
    case 'restart':
      startGame();
      break;
    case 'won':
      post({ type: 'won', day: S.day });
      break;
    case 'tab':
      setTab(arg);
      break;
    case 'slack': {
      const p = S.pings.find(x => x.id == arg);
      if (!p) break;
      S.pings = S.pings.filter(x => x !== p);
      if (arg2 == '1') gain(7);
      else damage(4);
      dirty = true;
      break;
    }
    case 'review': {
      if (+arg === S.review.bug) {
        gain(9);
        newReview();
      } else {
        damage(5);
      }
      break;
    }
    case 'apply': {
      if (S.apply || S.leads.filter(l => ACTIVE.includes(l.stage)).length >= 5) break;
      const l = S.listings.find(x => x.id == arg);
      if (l) {
        S.apply = { l, prog: 0 };
        S.listings = S.listings.filter(x => x !== l);
        S.listings.push(newListing());
      }
      break;
    }
    case 'join':
      startCall(+arg);
      break;
    case 'ans':
      answer(+arg);
      break;
    case 'accept':
      win();
      break;
    case 'lamp':
      resolveType('lights', '💡 Lamp on. The shape retreats.');
      break;
    case 'door':
      resolveType('door', '🚪 You open the door. Nobody. A note: "see you Monday".');
      break;
    case 'cat':
      resolveType('cat', '🫖 You catch the mug. Cat is unimpressed.');
      break;
    case 'exorcise':
      resolveType('glitch', '🔄 IDE restarted. It sounds relieved.');
      break;
    case 'salt':
      if (S.salt > 0 && S.now >= S.saltUntil) {
        S.salt--;
        S.saltUntil = S.now + 15;
        log('🧂 Salt ring poured. Demon cannot cross (15s).');
      }
      break;
    case 'duck':
      if (S.duckLeft > 0 && !S.duckArmed) {
        S.duckLeft--;
        S.duckArmed = true;
        log('🦆 Rubber duck on the desk. It will take the next hit.');
      }
      break;
    case 'coffee':
      if (S.now >= S.crashUntil) {
        S.coffeeUntil = S.now + 20;
        S.crashUntil = S.now + 32;
        log('☕ Coffee! Gains ×1.4 for 20s. The crash comes after.');
      }
      break;
    case 'hp':
      if (S.now >= S.hpCD) {
        S.hpUntil = S.now + 20;
        S.hpCD = S.now + 45;
        const w = S.scares.find(s => s.type === 'whisper');
        if (w) removeScare(w);
        log('🎧 Headphones on (20s). Whispers blocked. Pings come late.');
      }
      break;
    case 'banish': {
      const s = S.scares.find(x => x.id == arg);
      if (s) {
        removeScare(s);
        log('✋ You slam the lid on the face. It leaves. Sulking.');
        beep(600, .1, 'square');
      }
      break;
    }
    case 'fakereply': {
      const s = S.scares.find(x => x.id == arg);
      if (s) {
        removeScare(s);
        damage(10);
        S.nextScare = Math.min(S.nextScare, 1.5);
        log('You replied. "Manager" signs off with 🔥.');
      }
      break;
    }
    case 'fakeno': {
      const s = S.scares.find(x => x.id == arg);
      if (s) {
        removeScare(s);
        log('✖ Dismissed. Real managers use Jira.');
      }
      break;
    }
  }
  dirty = true;
  render();
}

/* clear the first scare of a type (answered prompt) */
function resolveType(type, msg) {
  const s = S.scares.find(x => x.type === type);
  if (s) {
    removeScare(s);
    log(msg);
    beep(700, .12, 'sine');
  }
}

/* roll a scare from the types unlocked for today; some are blocked by salt, duck, or headphones */
function spawnScare() {
  const types = Object.keys(DEFS).filter(k => DEFS[k].from <= S.day && !S.scares.some(s => s.type === k));
  if (!types.length) return;
  const type = pick(types), def = DEFS[type];
  if (S.now < S.saltUntil) {
    log('🧂 Salt ring holds. The demon hisses.');
    return;
  }
  if (S.duckArmed) {
    S.duckArmed = false;
    log('🦆 The duck took the hit. It squeaks. Hero.');
    beep(900, .1, 'square');
    return;
  }
  if (type === 'whisper' && S.now < S.hpUntil) {
    log('🎧 Headphones on. Whisper wasted.');
    return;
  }
  const sc = { id: uid++, type, def, until: S.now + def.ttl };
  post({ type: 'scare', kind: type, day: S.day });
  S.scares.push(sc);
  log(pick(def.quip));
  beep(rnd(70, 130), .4);
  shake();
  if (type === 'face') jumpscare('👹', true);
  else if (type === 'lights') {
    jumpscare('', false);
    noise(.25, .15);
  }
  else if (type === 'door') {
    thump();
    setTimeout(thump, 500);
    setTimeout(thump, 1000);
  }
  else if (type === 'whisper') {
    const w = pick(WHISPERS);
    floatText(w);
    speak(w);
  }
  else if (type === 'glitch' || type === 'fake') noise(.3, .15);
  if (type === 'face') makeFace(sc);
  if (type === 'fake') makeFake(sc);
}
