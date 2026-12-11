'use strict';
/* Main simulation loop: drain, job applications, interview timers, pings, scares, heartbeat. */

function tick(dt) {
  if (!S || S.paused || S.over) return;
  S.now += dt;
  S.t += dt;

  // drain: base rate grows by day; calls, the Docs tab and a coffee crash make it worse
  let mult = 1;
  if (S.call) mult = 1.5;
  else if (S.tab === 'jobs') mult = 1.8;
  if (S.now < S.crashUntil && S.now >= S.coffeeUntil) mult *= 1.5;
  let sd = 0;
  S.scares.forEach(s => sd += s.def.drain);
  S.P -= ((0.7 + 0.12 * S.day) * mult + sd) * dt;

  // apply progress: only advances while the Docs tab is open and not in a call
  if (S.apply && S.tab === 'jobs' && !S.call) {
    S.apply.prog += dt / 3;
    if (S.apply.prog >= 1) {
      const l = S.apply.l;
      S.leads.push({ id: uid++, name: l.name, role: l.role, stage: 'applied', at: S.now + rnd(10, 20) });
      S.apply = null;
      log('📨 Applied to ' + l.name + '.');
      dirty = true;
    }
  }

  // leads: applications resolve, interviews get scheduled, missed calls expire
  S.leads.forEach(l => {
    if (l.stage === 'applied' && S.now >= l.at) {
      const r = Math.random();
      if (r < .5) {
        l.stage = 'screen';
        l.exp = S.now + 30;
        log('📞 ' + l.name + ' wants a recruiter screen!');
        beep(660, .15, 'sine');
      } else if (r < .8) {
        l.stage = 'rejected';
        log('✉ ' + l.name + ': rejection email.');
      } else {
        l.stage = 'ghosted';
        log('👻 ' + l.name + ' ghosted you. Brutal.');
      }
      dirty = true;
    } else if (l.stage === 'techwait' && S.now >= l.at) {
      l.stage = 'tech';
      l.exp = S.now + 35;
      log('🧠 ' + l.name + ' invites you to a technical!');
      beep(660, .15, 'sine');
      dirty = true;
    } else if ((l.stage === 'screen' || l.stage === 'tech') && S.now >= l.exp && !(S.call && S.call.l === l)) {
      l.stage = 'missed';
      log('⏰ You missed the call with ' + l.name + '.');
      dirty = true;
    }
  });
  if (S.leads.length > 8) S.leads = S.leads.filter((l, i) => ACTIVE.includes(l.stage) || i > S.leads.length - 6);

  // call timer: running out counts as a wrong answer
  if (S.call) {
    S.call.tleft -= dt;
    if (S.call.tleft <= 0) answer(-1);
  }

  // pings: new ones arrive every few seconds; ignoring one costs productivity
  S.nextPing -= dt;
  if (S.nextPing <= 0) {
    if (S.pings.length < 4) {
      let p = pick(PINGS);
      if (Math.random() < aggr() * .6) p = pick(CREEPY);
      S.pings.push({
        id: uid++,
        from: p.from,
        text: p.text,
        opts: shuffle([{ t: p.good, ok: 1 }, { t: p.bad, ok: 0 }]),
        ttl: S.now < S.hpUntil ? 7 : 15,
        until: S.now + (S.now < S.hpUntil ? 7 : 15)
      });
      dirty = true;
    }
    S.nextPing = Math.max(4, rnd(6, 10) - S.day * .4);
  }
  S.pings = S.pings.filter(p => {
    if (S.now >= p.until) {
      damage(5);
      log('💬 Ignored ping from ' + p.from + '.');
      dirty = true;
      return false;
    }
    return true;
  });

  // scares: spawn on a timer that tightens with aggression; unanswered ones may penalise
  S.nextScare -= dt;
  if (S.nextScare <= 0) {
    if (S.scares.length < 3) spawnScare();
    const A = aggr();
    S.nextScare = rnd(9 - 5 * A, 16 - 8 * A);
  }
  S.scares.slice().forEach(sc => {
    if (S.now >= sc.until) {
      if (sc.def.pen) {
        damage(sc.def.pen);
        log('It got you. Cackling.');
        if (sc.type === 'face') jumpscare('💀', true);
      }
      removeScare(sc);
    }
  });

  // heartbeat (faster as productivity falls) + eyes in the dark
  if (S.P < 35) {
    S.hb = (S.hb || 0) - dt;
    if (S.hb <= 0) {
      thump();
      S.hb = .45 + S.P / 35 * .8;
    }
  }
  S.nextEyes = (S.nextEyes === undefined ? 6 : S.nextEyes) - dt;
  if (S.nextEyes <= 0) {
    if (aggr() > .25) eyes();
    S.nextEyes = Math.max(1.5, rnd(4, 10) - aggr() * 4);
  }

  // end states
  if (S.P <= 0) {
    S.P = 0;
    lose();
  } else if (S.t >= DAY_LEN) {
    endDay();
  }
}

/* rAF driver: holds while the 3D house has us paused (HOLD) */
function frame(ts) {
  const dt = Math.min(.25, (ts - lastTs) / 1000 || 0);
  lastTs = ts;
  if (HOLD) {
    requestAnimationFrame(frame);
    return;
  }
  tick(dt);
  if (S && S.scares.some(s => s.type === 'glitch')) updateTarget();
  requestAnimationFrame(frame);
}
