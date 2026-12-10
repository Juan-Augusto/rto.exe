/* Work phase: the MVP 2D game (index.html?embed=1) runs on the office PC inside the 3D house.
   Phase 'work' = sit at the desk and play the MVP exactly as before (the 3D demon is dormant, clock frozen).
   When the MVP posts 'won' (offer accepted + resigned) the phase becomes 'night' and the hunt begins.
   Standing up pauses the MVP. */
(function (H) {
  const SEAT = { x: 3.0, z: 3.6 }, SCREEN = { x: 3.0, z: 2.5 };
  const W = H.work = { phase: 'work', seated: false, flicker: 0, frame: null };
  const q = new URLSearchParams(location.search);
  W.phase = q.get('phase') === 'night' ? 'night' : 'work';

  const facing = (P, x, z, lim) => Math.abs(H.angDiff(Math.atan2(-(x - P.x), -(z - P.z)), P.yaw)) < lim;
  W.nearDesk = P => W.phase === 'work' && !W.seated && !P.hidden && Math.hypot(SEAT.x - P.x, SEAT.z - P.z) < 1.7 && facing(P, SCREEN.x, SCREEN.z, 1.1);
  W.camPose = () => ({ x: SEAT.x, y: 1.22, z: SEAT.z - 0.05, yaw: 0, pitch: -0.14 });

  // ---- 3D props: monitor, keyboard, chair, screen glow ----
  H.initWork = function (scene) {
    const dark = new THREE.MeshLambertMaterial({ color: 0x1c1c20 });
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 0.04), dark); mon.position.set(SCREEN.x, 1.02, 2.3); scene.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.38), new THREE.MeshBasicMaterial({ color: 0x4aa8ff })); scr.position.set(SCREEN.x, 1.02, 2.325); scene.add(scr);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.06), dark); stand.position.set(SCREEN.x, 0.88, 2.3); scene.add(stand);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.16), dark); kb.position.set(SCREEN.x, 0.8, 2.72); scene.add(kb);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), dark); seat.position.set(SEAT.x, 0.5, SEAT.z + 0.35); scene.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.06), dark); back.position.set(SEAT.x, 0.85, SEAT.z + 0.6); scene.add(back);
    W.glow = new THREE.PointLight(0x6aa8ff, 0.55, 4, 1.6); W.glow.position.set(SCREEN.x, 1.1, 2.9); scene.add(W.glow); W.scr = scr;

    // ---- overlay ----
    const css = document.createElement('style');
    css.textContent = '#pc{position:fixed;inset:0;display:none;z-index:8;background:radial-gradient(ellipse at center,rgba(0,0,0,.35) 45%,rgba(0,0,0,.92) 100%)}' +
      '#pc .bez{position:absolute;left:9%;top:6%;width:82%;height:84%;border:14px solid #17171b;border-radius:14px;box-shadow:0 0 70px #4aa8ff44,inset 0 0 30px #000;overflow:hidden;background:#000}' +
      '#pc iframe{width:100%;height:100%;border:0;display:block}' +
      '#pc .scan{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0 1px,transparent 1px 3px)}' +
      '#pc .stand{position:absolute;bottom:1.2%;left:50%;transform:translateX(-50%);font:12px ui-monospace,Consolas,monospace;color:#9fb3d9;background:#0c0f16;border:1px solid #3a4560;padding:4px 14px;border-radius:4px;cursor:pointer}' +
      '#banner{position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:20;text-align:center;color:#e8dfc4;font:15px ui-monospace,Consolas,monospace;background:rgba(0,0,0,.7);border:1px solid #5a5240;padding:14px 26px;border-radius:6px;max-width:520px;opacity:0;transition:opacity 1s;pointer-events:none}' +
      '#banner.on{opacity:1}#banner h2{margin:0 0 6px;letter-spacing:3px;color:#d9c27a;font-size:18px}';
    document.head.appendChild(css);
    const pc = W.pc = document.createElement('div'); pc.id = 'pc';
    pc.innerHTML = '<div class="bez"><div class="scan"></div></div><button class="stand">[Esc] Stand up</button>';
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

  W.sit = function () {
    const A = H.api; if (!A || W.seated) return;
    const P = A.P;
    H.fade(() => {
      if (H.api) for (const k in H.api.keys) H.api.keys[k] = false;
      W.seated = true; P.x = SEAT.x; P.z = SEAT.z; P.yaw = 0; P.pitch = 0;
      document.exitPointerLock && document.exitPointerLock();
      W.pc.style.display = 'block';
      if (!W.frame) {
        const f = W.frame = document.createElement('iframe'); f.src = 'index.html?embed=1'; f.setAttribute('allow', 'autoplay');
        f.addEventListener('load', () => post({ type: 'pause', v: !W.seated }));
        W.pc.querySelector('.bez').insertBefore(f, W.pc.querySelector('.scan'));
      }
      post({ type: 'pause', v: false });
      setTimeout(() => { try { W.frame.contentWindow.focus(); } catch (e) {} }, 50);
    });
  };

  W.stand = function (relock) {
    if (!W.seated) return;
    W.seated = false; W.pc.style.display = 'none'; post({ type: 'pause', v: true });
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
  W.cue = function (kind) {
    const T = H.T, S = H.sfx; if (!T || !S) return;
    if (kind === 'door') {
      const shut = T.doors.filter(d => !d.open);
      const off = shut.find(d => d.x === 3 && d.y === 6), d = (off && Math.random() < 0.6) ? off : shut[Math.floor(Math.random() * shut.length)];
      if (d) { d.rate = 0.6; d.open = true; S.creakAt(d.x + 0.5, d.y + 0.5); setTimeout(() => S.footsteps(3, 0.2), 900); }
      else S.thump(0.6);
    } else if (kind === 'lights') {
      W.flicker = 1.4; S.creak(0.4);
      const l = T.lights.find(q => q.room === 'o'); if (l && l.on) setTimeout(() => { l.on = false; if (l.lamp) l.lamp.intensity = 0; }, 1400);
    } else if (kind === 'face') { W.flare = 0.8; S.thump(0.9); }
    else if (kind === 'glitch' || kind === 'fake') { W.glitch = 0.7; S.whisper(1); }
    else { W.flicker = 0.5; S.whisper(1.6); setTimeout(() => S.footsteps(2, 0.12), 700); }
  };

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
    W.stand(true); W.phase = 'night'; W.syncText();
    A.G.minutes = 18 * 60; A.G.t = 0; A.G.menace = 0;
    const sp = A.spawnFar(); A.resetDemon(sp[0], sp[1]);
    const msg = 'Resignation sent. The contract is void.<br>Something in the house just noticed.<br><br>Survive until midnight.';
    const p = document.getElementById('sp1'); if (p) p.innerHTML = '<b style="color:#d9c27a">OFFER ACCEPTED</b><br>' + msg; // shown on the click-to-resume screen
    setTimeout(() => { const o = document.getElementById('start'); if (o && o.hidden) W.say('OFFER ACCEPTED', msg, 8000); }, 400); // mouse already locked: use the banner instead
  };

  H.updateWork = function (dt) {
    if (W.glow) {
      W.glow.intensity = W.phase === 'night' ? 0.15 : 0.55;
      let col = W.phase === 'night' ? 0x111820 : 0x4aa8ff, gcol = 0x6aa8ff;
      if (W.flare > 0) { W.flare -= dt; col = 0xff3030; gcol = 0xff2020; W.glow.intensity = 1.6 * Math.max(0, W.flare / 0.8) + 0.4; }
      if (W.glitch > 0) { W.glitch -= dt; col = Math.random() < 0.5 ? 0x4aa8ff : 0xb0ffd0; W.glow.intensity = 0.3 + Math.random() * 0.8; }
      if (W.scr) W.scr.material.color.setHex(col);
      W.glow.color.setHex(gcol);
    }
    // ambient: now and then something walks past outside while you work; more often on later days
    if (W.seated && W.phase === 'work' && H.sfx) {
      W.amb = (W.amb === undefined ? 20 : W.amb) - dt;
      if (W.amb <= 0) { H.sfx.footsteps(2 + Math.floor(Math.random() * 3), 0.1 + 0.03 * (W.day || 1)); W.amb = (30 + Math.random() * 30) / (1 + 0.25 * ((W.day || 1) - 1)); }
    }
    const lamp = H.lamps && H.lamps.office;
    if (W.flicker > 0) {
      W.flicker -= dt;
      if (lamp) { const lt = H.T && H.T.lights.find(l => l.room === 'o'); const base = lt ? (lt.on ? lt.base : 0) : lamp.intensity; lamp.intensity = Math.sin(W.flicker * 55) > 0.1 ? base : 0.05; if (W.flicker <= 0) lamp.intensity = base; }
    }
  };
})(window.H = window.H || {});
