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

  const post = m => { try { W.frame && W.frame.contentWindow.postMessage(Object.assign({ rto: 1 }, m), '*'); } catch (e) {} };

  W.sit = function () {
    const A = H.api; if (!A || W.seated) return;
    const P = A.P;
    H.fade(() => {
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
    const A = H.api; if (relock && A && A.canvas.requestPointerLock && !A.noLock) { try { A.canvas.requestPointerLock(); } catch (e) {} }
  };

  W.onMessage = function (m) {
    if (m.type === 'stand') W.stand(true);
    else if (m.type === 'won') W.startNight();
    else if (m.type === 'scare') { W.flicker = m.kind === 'lights' ? 1.2 : 0.5; if (H.sfx) H.sfx.creak(m.kind === 'door' ? 1 : 0.5); }
  };

  W.say = function (title, text, ms) {
    W.banner.innerHTML = '<h2>' + title + '</h2>' + text; W.banner.className = 'on';
    clearTimeout(W._bt); W._bt = setTimeout(() => { W.banner.className = ''; }, ms || 6000);
  };

  W.setPhase = function (ph) {
    W.phase = ph;
    if (ph === 'work') { W.stand(false); } else { W.stand(false); }
  };

  // end of the work phase: resign, then the house hunt starts
  W.startNight = function () {
    const A = H.api; if (!A) return;
    W.stand(true); W.phase = 'night';
    A.G.minutes = 18 * 60; A.G.t = 0; A.G.menace = 0;
    const sp = A.spawnFar(); A.resetDemon(sp[0], sp[1]);
    W.say('OFFER ACCEPTED', 'Resignation sent. The contract is void.<br>Something in the house just noticed.<br><br>Survive until midnight.', 8000);
  };

  H.updateWork = function (dt) {
    if (W.glow) {
      W.glow.intensity = W.phase === 'night' ? 0.15 : 0.55;
      if (W.scr) W.scr.material.color.setHex(W.phase === 'night' ? 0x111820 : 0x4aa8ff);
    }
    const lamp = H.lamps && H.lamps.office;
    if (W.flicker > 0) {
      W.flicker -= dt;
      if (lamp) { const lt = H.T && H.T.lights.find(l => l.room === 'o'); const base = lt ? (lt.on ? lt.base : 0) : lamp.intensity; lamp.intensity = Math.sin(W.flicker * 55) > 0.1 ? base : 0.05; if (W.flicker <= 0) lamp.intensity = base; }
    }
  };
})(window.H = window.H || {});
