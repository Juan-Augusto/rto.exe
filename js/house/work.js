/* Work phase: the MVP 2D game (index.html?embed=1) runs on the office PC inside the 3D house.
   Phase 'work' = sit at the desk and play the MVP exactly as before (the 3D demon is dormant, clock frozen).
   When the MVP posts 'won' (offer accepted + resigned) the phase becomes 'night' and the hunt begins.
   Standing up pauses the MVP. */
(function (H) {
  const SEAT = { x: 3.0, z: 3.6 }, SCREEN = { x: 3.0, z: 2.5 };
  const W = H.work = { phase: 'work', seated: false, flicker: 0, frame: null };
  const q = new URLSearchParams(location.search);
  W.phase = (q.get('phase') === 'night' || H.MAPNAME === 'arena') ? 'night' : 'work'; // the arena has no PC

  const facing = (P, x, z, lim) => Math.abs(H.angDiff(Math.atan2(-(x - P.x), -(z - P.z)), P.yaw)) < lim;
  W.nearDesk = P => W.phase === 'work' && !W.seated && !P.hidden && Math.hypot(SEAT.x - P.x, SEAT.z - P.z) < 1.7 && facing(P, SCREEN.x, SCREEN.z, 1.1);
  // swivel chair: put the mouse at the left/right screen edge to turn (you can turn all the way round to the door); the monitor slides out of view
  W.look = 0; W.edge = 0; W.away = false;
  W.camPose = () => ({ x: SEAT.x, y: 1.22, z: SEAT.z - 0.05, yaw: W.look, pitch: -0.14 * (1 - Math.min(1, Math.abs(W.look) / 0.6)) });

  // ---- 3D props: monitor, keyboard, chair, screen glow ----
  H.initWork = function (scene) {
    if (H.MAPNAME === 'arena') { W.glow = null; }
    const dark = new THREE.MeshLambertMaterial({ color: 0x1c1c20 });
    const arena = H.MAPNAME === 'arena';
    if (!arena) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 0.04), dark); mon.position.set(SCREEN.x, 1.02, 2.3); scene.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.38), new THREE.MeshBasicMaterial({ color: 0x4aa8ff })); scr.position.set(SCREEN.x, 1.02, 2.325); scene.add(scr);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.06), dark); stand.position.set(SCREEN.x, 0.88, 2.3); scene.add(stand);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.16), dark); kb.position.set(SCREEN.x, 0.8, 2.72); scene.add(kb);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark); seat.position.set(SEAT.x, 0.5, SEAT.z + 0.35); scene.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.06), dark); back.position.set(SEAT.x, 0.85, SEAT.z + 0.6); scene.add(back);
    // the hallway is dark during the work phase: you can almost make it out through the open door
    { const hl = H.T && H.T.lights.find(l => l.room === 'h'); if (hl && W.phase === 'work') { hl.on = false; if (hl.lamp) hl.lamp.intensity = 0.04; } }
    W.glow = new THREE.PointLight(0x6aa8ff, 0.55, 4, 1.6); W.glow.position.set(SCREEN.x, 1.1, 2.9); scene.add(W.glow); W.scr = scr;
    }

    // ---- overlay ----
    const css = document.createElement('style');
    css.textContent = '#pc{position:fixed;inset:0;display:none;z-index:8}' +
      '#pc .vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,.35) 45%,rgba(0,0,0,.92) 100%)}' +
      '#pc .lk{position:absolute;top:50%;transform:translateY(-50%);font:22px ui-monospace,Consolas,monospace;color:#6b7790;opacity:.55;pointer-events:none;animation:lkp 2.4s ease-in-out infinite}#pc .lk.l{left:1.5%}#pc .lk.r{right:1.5%}@keyframes lkp{50%{opacity:.15}}' +
      '#pc .bez{position:absolute;left:9%;top:6%;width:82%;height:84%;border:14px solid #17171b;border-radius:14px;box-shadow:0 0 70px #4aa8ff44,inset 0 0 30px #000;overflow:hidden;background:#000}' +
      '#pc iframe{width:100%;height:100%;border:0;display:block}' +
      '#pc .refl{position:absolute;bottom:0;width:26%;height:84%;left:62%;opacity:0;pointer-events:none;background:url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 100 140%27><ellipse cx=%2750%27 cy=%2728%27 rx=%2717%27 ry=%2722%27 fill=%27black%27/><path d=%27M8 140 C10 85 28 66 50 66 C72 66 90 85 92 140Z%27 fill=%27black%27/></svg>") center bottom/contain no-repeat;filter:drop-shadow(0 0 7px rgba(140,165,220,.35)) blur(.6px)}' +
      '#pc .refl.go{animation:refl 1.5s ease-in-out}@keyframes refl{0%{opacity:0}25%{opacity:.5}45%{opacity:.42}60%{opacity:.5}100%{opacity:0}}' +
      '#pc .scan{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 1px,transparent 1px 3px)}' +
      '#pc .stand{position:absolute;bottom:1.2%;left:50%;transform:translateX(-50%);font:12px ui-monospace,Consolas,monospace;color:#9fb3d9;background:#0c0f16;border:1px solid #3a4560;padding:4px 14px;border-radius:4px;cursor:pointer}' +
      '#banner{position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:20;text-align:center;color:#e8dfc4;font:15px ui-monospace,Consolas,monospace;background:rgba(0,0,0,.7);border:1px solid #5a5240;padding:14px 26px;border-radius:6px;max-width:520px;opacity:0;transition:opacity 1s;pointer-events:none}' +
      '#banner.on{opacity:1}#banner h2{margin:0 0 6px;letter-spacing:3px;color:#d9c27a;font-size:18px}';
    document.head.appendChild(css);
    const pc = W.pc = document.createElement('div'); pc.id = 'pc';
    pc.innerHTML = '<div class="vig"></div><div class="bez"><div class="refl"></div><div class="scan"></div></div><span class="lk l">◀</span><span class="lk r">▶</span><button class="stand">[Esc] Stand up</button>';
    // edge-of-screen hover turns the chair
    pc.addEventListener('mousemove', e => { const fx = e.clientX / innerWidth; W.edge = fx < 0.09 ? 0.35 + 0.65 * (0.09 - fx) / 0.09 : fx > 0.91 ? -(0.35 + 0.65 * (fx - 0.91) / 0.09) : 0; });
    pc.addEventListener('mouseleave', () => { W.edge = 0; });
    document.body.appendChild(pc);
    pc.querySelector('.stand').addEventListener('click', e => { e.stopPropagation(); W.stand(true); });
    W.banner = document.createElement('div'); W.banner.id = 'banner'; document.body.appendChild(W.banner);
    addEventListener('message', e => { if (W.frame && e.source === W.frame.contentWindow && e.data && e.data.rto) W.onMessage(e.data); });
    addEventListener('keydown', e => { if (W.seated && e.code === 'Escape') W.stand(true); });
  };

  // title/resume overlay text follows the phase
  W.syncText = function () {
    const p = document.getElementById('sp1'); if (!p) return;
    p.innerHTML = W.phase === 'work' ? 'Your contract says they cannot fire you.<br>It says nothing about what they send to your house.<br>Sit at your PC (office), keep working, find a new job.' : 'You resigned. The contract lapses at midnight.<br>The demon has until then.';
  };

  W.refocus = function () {
    const A = H.api; try { if (W.frame) W.frame.blur(); } catch (e) {}
    try { window.focus(); if (A) { A.canvas.tabIndex = -1; A.canvas.focus({ preventScroll: true }); } if (document.activeElement && document.activeElement !== A.canvas && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
  };

  const post = m => { try { W.frame && W.frame.contentWindow.postMessage(Object.assign({ rto: 1 }, m), '*'); } catch (e) {} };
  // settings (mute / reduced scares / difficulty) go to the PC frame too
  W.relay = function (s) { post({ type: 'settings', s: s }); };

  W.sit = function () {
    const A = H.api; if (!A || W.seated) return;
    const P = A.P;
    H.fade(() => {
      if (H.api) for (const k in H.api.keys) H.api.keys[k] = false;
      W.seated = true; W.look = 0; W.edge = 0; P.x = SEAT.x; P.z = SEAT.z; P.yaw = 0; P.pitch = 0;
      document.exitPointerLock && document.exitPointerLock();
      W.pc.style.display = 'block';
      if (!W.frame) {
        const f = W.frame = document.createElement('iframe'); f.src = 'index.html?embed=1'; f.setAttribute('allow', 'autoplay');
        f.addEventListener('load', () => { post({ type: 'pause', v: !W.seated }); W.relay(RTOSettings.get()); });
        W.pc.querySelector('.bez').insertBefore(f, W.pc.querySelector('.scan'));
      }
      post({ type: 'pause', v: false });
      setTimeout(() => { try { W.frame.contentWindow.focus(); } catch (e) {} }, 50);
    });
  };

  W.stand = function (relock) {
    if (!W.seated) return;
    W.seated = false; W.standAt = performance.now(); W.pc.style.display = 'none'; post({ type: 'pause', v: true }); W.look = 0; W.edge = 0; W.away = false;
    const A = H.api;
    // keyboard focus is still inside the PC frame (we clicked / pressed Esc in it), so WASD would go nowhere while the mouse looks around: take focus back, and drop keys whose keyup we never saw
    if (A) { for (const k in A.keys) A.keys[k] = false; W.refocus(); setTimeout(W.refocus, 120); }
    if (relock && A && A.canvas.requestPointerLock && !A.noLock) {
      try { A.canvas.requestPointerLock(); } catch (e) {}
      A.resume(); // the browser refuses to re-lock the mouse without a click in this page: show 'click to resume'
    }
  };

  W.onMessage = function (m) {
    if (m.type === 'menu') { if (H.devToggleMenu) H.devToggleMenu(); if (!H.menuOpen) setTimeout(() => { try { W.frame.contentWindow.focus(); } catch (e) {} }, 30); }
    else if (m.type === 'stand') W.stand(true);
    else if (m.type === 'won') { W.day = m.day; W.startNight(); }
    else if (m.type === 'scare') { if (m.day) W.day = m.day; W.cue(m.kind); }
  };

  // ---- the house reacts to what is happening on the PC ----
  // door: a door in the house slowly opens (it stays open when you stand up); lights: the office light dies;
  // face: monitor flares red + thump; glitch/fake: screen glitches; whisper: breath of noise + footsteps outside
  // Escalation by day (the 2D game's day): 1 = sounds and the dark only; 2 = something in the hall; 3 = reflection behind you in the monitor;
  // 4 = the chair turns by itself; 5 = it is closer (near the door); 6 = in the doorway itself. Always half-seen, never a stare.
  W.cue = function (kind) {
    const T = H.T, S = H.sfx; if (!T || !S) return;
    const m = H.RS ? 0.4 : 1; // reduced scares: every cue plays quieter
    const day = W.day || 1, od = T.doors.find(d => d.x === 3 && d.y === 6);
    const hallSpot = () => day >= 6 ? 'doorway' : day >= 5 ? 'hallNear' : 'hall';
    if (kind === 'door') {
      // the demon opens the office door (shut by default). Day 2+: slow footsteps come up behind you first, then a loud creak.
      const openIt = () => {
        od.rate = 0.55; od.open = true; S.creakAt(od.x + 0.5, od.y + 0.5, m);
        setTimeout(() => S.thump(0.5 * m), 700);
        setTimeout(() => S.footsteps(2, 0.14 * m), 1500);
        if (day >= 2) setTimeout(() => W.glance(hallSpot(), true), 1800); // armed: shown only when you turn toward the door
      };
      const go = () => { if (day >= 2) { S.approach(4, 0.08 * m); setTimeout(openIt, 2500); } else openIt(); };
      if (od && od.open) { od.rate = 3; od.open = false; S.thump(0.8 * m); setTimeout(go, 3500); } // already open: it slams shut, then opens again
      else if (od) go();
      else S.thump(0.6 * m);
    } else if (kind === 'lights') {
      W.flicker = 1.4; S.creak(0.4 * m);
      const l = T.lights.find(q => q.room === 'o'); if (l && l.on) setTimeout(() => { l.on = false; if (l.lamp) l.lamp.intensity = 0; }, 1400);
      setTimeout(() => {
        const armed = day >= 2 && W.glance('corner');
        if (armed && day >= 4 && Math.random() < 0.6) W.drift(-0.9, 2.4); // the chair creaks round by itself, toward the corner
      }, 1600);
    } else if (kind === 'face') {
      W.flare = 0.8; S.thump(0.9 * m);
      if (day >= 3) setTimeout(() => W.reflect(), 500); // something stands behind you, reflected in the monitor
    } else if (kind === 'glitch' || kind === 'fake') {
      W.glitch = 0.7; S.whisper(m);
      if (od && od.open && day >= 2 && !W.actor && Math.random() < 0.5) W.spawnActor('walk', 9.5, 7.6, Math.PI / 2); // a shadow crosses the open doorway
    } else { // whisper: it breathes past behind you, left to right
      W.flicker = 0.5; S.sweep(1.2 * m, Math.random() < 0.5 ? 1 : -1); setTimeout(() => S.footsteps(2, 0.12 * m), 900);
      if (day >= 3 && od && od.open) W.glance(hallSpot());
      else if (day >= 3) W.glance('corner');
    }
  };

  // chair turns by itself: ignore your mouse for a moment and ease to the target angle
  W.drift = function (target, secs) { if (W.seated) { W.driftTo = { target, t: secs }; if (H.sfx) H.sfx.creak(0.7); } };
  // dark shape behind you, in the monitor: fades in/out over ~1.4 s
  W.reflect = function () {
    const el = W.pc && W.pc.querySelector('.refl'); if (!el || !W.seated || W.away) return;
    el.style.left = Math.random() < 0.5 ? '62%' : '8%'; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    if (H.sfx) H.sfx.whisper(H.RS ? 0.2 : 0.5);
  };

  // ---- glances (Jaws rule: never confront, only hint) ----
  // A figure is only ever half-seen: far away, in a dark spot, for a second or two. It is "armed" until you happen to turn your chair that way;
  // then the room dims, the figure flickers in and out, and it is gone. Nothing waits for you, nothing stares back, you are never sure.
  W.actor = null; W.dim = 0;
  const GLANCE = { hall: [3.5, 8.3, 0], hallNear: [3.5, 7.25, 0], doorway: [3.5, 6.55, 0], corner: [5.6, 1.5, -0.8] }; // opposite the open office door in the dark hall / far dark corner
  W.spawnActor = function (mode, x, z, yaw) {
    if (W.phase !== 'work' || W.actor) return false;
    W.actor = { mode, x, z, yaw, life: mode === 'walk' ? 14 : 22, on: mode === 'walk', t: 0, shown: false };
    return true;
  };
  W.glance = function (where, sure) {
    const p = Math.min(0.9, 0.5 + 0.08 * (W.day || 1));
    if (!sure && Math.random() > p) return false;
    const g = GLANCE[where]; return W.spawnActor('glance', g[0], g[1], g[2]);
  };
  W.actorOn = () => !!(W.actor && W.actor.on);
  // visibility pattern of a glance (seconds): on/off flickers, then gone
  const PATTERN = [[0.45, 0.75], [0.95, 1.1], [1.35, 2.1]]; // the room dims first (0.45 s), then it flickers in

  W.say = function (title, text, ms) {
    W.banner.innerHTML = '<h2>' + title + '</h2>' + text; W.banner.className = 'on';
    clearTimeout(W._bt); W._bt = setTimeout(() => { W.banner.className = ''; }, ms || 6000);
  };

  W.setPhase = function (ph) {
    W.phase = ph; W.syncText();
    if (ph === 'work') { W.stand(false); } else { W.stand(false); }
  };

  // end of the work phase: resign, then the house hunt starts
  W.startNight = function () {
    const A = H.api; if (!A) return;
    W.stand(true); W.phase = 'night'; W.syncText(); W.actor = null; W.dim = 0; H.applyFlags();
    { const hl = H.T && H.T.lights.find(l => l.room === 'h'); if (hl) { hl.on = true; if (hl.lamp) hl.lamp.intensity = hl.base; } } // lights come on for the night
    A.G.minutes = 18 * 60; A.G.t = 0; A.G.menace = 0;
    const sp = A.spawnFar(); A.resetDemon(sp[0], sp[1]);
    H.takeCheckpoint(true); // 18:00 start
    const msg = 'Resignation sent. The contract is void.<br>Something in the house just noticed.<br><br>Survive until midnight.';
    const p = document.getElementById('sp1'); if (p) p.innerHTML = '<b style="color:#d9c27a">OFFER ACCEPTED</b><br>' + msg; // shown on the click-to-resume screen
    setTimeout(() => { const o = document.getElementById('start'); if (o && o.hidden) W.say('OFFER ACCEPTED', msg, 8000); }, 400); // mouse already locked: use the banner instead
  };

  H.updateWork = function (dt) {
    // swivel chair + monitor slide
    if (W.seated && W.driftTo) {
      W.look += (W.driftTo.target - W.look) * Math.min(1, dt * 1.3); W.driftTo.t -= dt;
      if (W.driftTo.t <= 0) W.driftTo = null;
    } else if (W.seated) {
      if (Math.abs(W.edge) > 0.01) W.look = Math.max(-3.2, Math.min(3.2, W.look + W.edge * 2.0 * dt));
      else W.look += (0 - W.look) * Math.min(1, dt * 2.2);
    } else W.look = 0;
    const away = Math.abs(W.look) > 0.3;
    if (W.pc && W.seated) {
      const vis = Math.max(0, Math.min(1, 1 - (Math.abs(W.look) - 0.12) / 0.4)), bez = W.pc.firstElementChild.nextElementSibling;
      bez.style.opacity = vis.toFixed(2); bez.style.transform = 'translateX(' + (W.look * 55).toFixed(1) + 'vw)'; bez.style.pointerEvents = away ? 'none' : '';
      W.pc.firstElementChild.style.opacity = (0.35 + 0.65 * vis).toFixed(2);
      if (away !== W.away) { try { if (away) W.frame.blur(); else W.frame.contentWindow.focus(); } catch (e) {} } // can't type while turned away
    }
    W.away = away;
    // the figure
    const a = W.actor, D = H.api && H.api.D;
    let dimTarget = 0;
    if (a && D) {
      a.life -= dt;
      if (a.mode === 'walk') { a.x -= 1.5 * dt; D.moving = true; D.stride += 1.5 * dt; D.yaw = Math.PI / 2; dimTarget = 0.6; if (a.x < 0.8) a.life = 0; }
      else {
        D.moving = false; D.yaw = a.yaw;
        const dir = Math.atan2(-(a.x - SEAT.x), -(a.z - SEAT.z));
        if (!a.shown && W.seated && W.away && Math.abs(H.angDiff(dir, W.look)) < 0.55) { a.shown = true; a.t = 0; if (H.sfx) H.sfx.whisper(H.RS ? 0.3 : 0.8); }
        if (a.shown) {
          a.t += dt; dimTarget = 1;
          // reduced scares: the figure stays put for a moment instead of flickering in and out
          a.on = H.RS ? (a.t >= 0.45 && a.t < 2.0) : PATTERN.some(p => a.t >= p[0] && a.t < p[1]);
          if (a.t > 2.4) a.life = 0;
        }
      }
      D.x = a.x; D.z = a.z; D.state = 'patrol'; D.sees = false; D.dist = Math.hypot(a.x - SEAT.x, a.z - SEAT.z);
      if (a.life <= 0) { W.actor = null; D.x = 30; D.z = 14; D.moving = false; }
    }
    // the room dims while something is half-seen: heavier fog and less ambient, so a black shape is only almost there
    W.dim += (dimTarget - W.dim) * Math.min(1, dt * 4);
    const scn = H.api && H.api.scene;
    if (scn && W.phase === 'work' && !(H.FLAGS && H.FLAGS.fullbright)) {
      if (a) W._ad = Math.max(2, D ? D.dist : 4);
      // fog thick enough that the figure keeps only ~25% of its contrast: a dark shape you are not sure about
      if (W.dim > 0.01) { scn.fog.density = 0.14 + Math.max(0, 1.2 / (W._ad || 4) - 0.14) * W.dim; H.ambient.intensity = 1 - 0.5 * W.dim; W._dimOn = true; }
      else if (W._dimOn) { W._dimOn = false; H.applyFlags(); }
    }
    if (W.glow) {
      W.glow.intensity = W.phase === 'night' ? 0.15 : 0.55;
      let col = W.phase === 'night' ? 0x111820 : 0x4aa8ff, gcol = 0x6aa8ff;
      if (W.flare > 0) { W.flare -= dt; col = 0xff3030; gcol = 0xff2020; W.glow.intensity = (H.RS ? 0.5 : 1.6) * Math.max(0, W.flare / 0.8) + 0.4; }
      if (W.glitch > 0) { W.glitch -= dt; if (!H.RS) { col = Math.random() < 0.5 ? 0x4aa8ff : 0xb0ffd0; W.glow.intensity = 0.3 + Math.random() * 0.8; } else W.glow.intensity = 0.5; } // reduced: no colour strobe
      if (W.scr) W.scr.material.color.setHex(col);
      W.glow.color.setHex(gcol);
    }
    // ambient: now and then something walks past outside while you work; more often on later days
    if (W.seated && W.phase === 'work' && H.sfx) {
      W.amb = (W.amb === undefined ? 20 : W.amb) - dt;
      if (W.amb <= 0) {
        const od = H.T && H.T.doors.find(d => d.x === 3 && d.y === 6);
        if (od && od.open && !W.actor && Math.random() < 0.45) W.spawnActor('walk', 9.5, 7.6, Math.PI / 2); // someone passes the open office door
        H.sfx.footsteps(2 + Math.floor(Math.random() * 3), 0.1 + 0.03 * (W.day || 1)); W.amb = (30 + Math.random() * 30) / (1 + 0.25 * ((W.day || 1) - 1)); }
    }
    const lamp = H.lamps && H.lamps.office;
    if (W.flicker > 0) {
      W.flicker -= dt;
      if (lamp) { const lt = H.T && H.T.lights.find(l => l.room === 'o'); const base = lt ? (lt.on ? lt.base : 0) : lamp.intensity; lamp.intensity = H.RS ? base * 0.45 : (Math.sin(W.flicker * 55) > 0.1 ? base : 0.05); if (W.flicker <= 0) lamp.intensity = base; } // reduced: dims, does not strobe
    }
  };
})(window.H = window.H || {});
