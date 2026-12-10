/* Hiding: wardrobe / under the bed / shower. Enter & leave with E, peek with the mouse (limited arc),
   breath meter drains while the demon is near (fast while it is looking in your spot). 0 breath = you gasp. */
(function (H) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  H.fade = function (cb) {
    const f = document.getElementById('fade'); if (!f) return cb();
    f.style.opacity = 1; setTimeout(() => { cb(); f.style.opacity = 0; }, 170);
  };

  // closest spot you can use right now: standing at its entrance and facing it
  H.nearSpot = function (P) {
    let best = null, bd = 1e9;
    for (const sp of H.HIDES) {
      const d = Math.hypot(sp.enter.x - P.x, sp.enter.z - P.z);
      if (d > 1.5) continue;
      const ang = Math.abs(H.angDiff(Math.atan2(-(sp.center.x - P.x), -(sp.center.z - P.z)), P.yaw));
      if (ang > 1.0) continue;
      if (d < bd) { bd = d; best = sp; }
    }
    return best;
  };

  H.tryHide = function () {
    const A = H.api; if (!A || A.G.caught || A.G.over || H.menuOpen) return;
    const P = A.P;
    if (P.hidden) { if (performance.now() >= (P.hideLock || 0)) H.exitHide(); return; }
    const sp = H.nearSpot(P);
    if (sp) H.enterHide(sp);
  };

  H.enterHide = function (sp) {
    const A = H.api, P = A.P;
    P.hideLock = performance.now() + 700;
    H.fade(() => {
      P.hidden = true; P.hideSpot = sp; P.x = sp.enter.x; P.z = sp.enter.z; P.hy = 0; P.hp = 0;
      P.moving = false; P.noise = 0; P.burstV = 0.35; P.burstT = 0.5; // the door creaks: close demons hear it
      P.crouch = false; P.sprint = false; P.peek = false; P.prevPeek = false; P.peekAmt = 0;
      A.flash.visible = false;
      const s = document.getElementById('slats'); s.className = 'on ' + sp.slats;
      if (H.creak) H.creak();
    });
  };

  H.exitHide = function (silent) {
    const A = H.api; if (!A) return; const P = A.P;
    if (!P.hidden) return;
    const out = () => {
      const sp = P.hideSpot;
      P.hidden = false; P.hideSpot = null; P.x = sp.enter.x; P.z = sp.enter.z; P.yaw = sp.yaw; P.pitch = 0;
      A.flash.visible = A.G.flashOn;
      document.getElementById('slats').className = '';
      if (!silent) { P.burstV = 0.35; P.burstT = 0.4; if (H.creak) H.creak(); }
      A.D.knownSpot = null;
    };
    if (silent) out(); else H.fade(out);
  };

  // breath + noise bookkeeping; call every frame after movement
  H.updateBreath = function (P, D, F, dt) {
    if (P.breath === undefined) P.breath = 100;
    if (P.burstT > 0) P.burstT -= dt;
    if (P.hidden) {
      const atSpot = D.state === 'check' && D.checkSpot === P.hideSpot && D.checkPhase === 'look' && D.opened;
      // peeking is silent and lets you catch your breath even with the demon close (the risk is being seen)
      let rate = atSpot ? -35 : P.peek ? 16 : D.dist < 8 ? -6 : 22;
      if (rate < 0) rate *= (F.breathMul || 1); // difficulty: how fast you run out of air
      P.breath = F.infBreath ? 100 : clamp(P.breath + rate * dt, 0, 100);
      P.noise = P.breath <= 0 ? 0.7 : 0; // out of breath: gasp
    } else P.breath = Math.min(100, P.breath + 12 * dt);
    if (P.burstT > 0) P.noise = Math.max(P.noise, P.burstV || 0);
  };
})(window.H = window.H || {});
