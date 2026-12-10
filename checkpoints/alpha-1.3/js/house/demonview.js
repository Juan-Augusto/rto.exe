/* Demon visuals: tall dark figure, long arms, uncanny canvas-drawn face that blinks out of sync, talks silently,
   tracks the player with its pupils, and turns its head to watch you. Face is only lit by the flashlight (plus faint glow). */
(function (H) {
  // ---- face painter (200x260 space) shared by the 3D head and the jumpscare overlay ----
  H.drawFace = function (g, st) {
    st = st || {};
    g.clearRect(0, 0, 200, 260);
    const E = (x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
    const sk = g.createRadialGradient(100, 113, 6, 100, 132, 112);
    sk.addColorStop(0, '#e8dfce'); sk.addColorStop(0.7, '#c7b9a4'); sk.addColorStop(1, '#4a3f36');
    E(100, 132, 72, 104, sk);
    E(62, 117, 25, 20, 'rgba(26,18,12,.4)'); E(140, 120, 27, 21, 'rgba(26,18,12,.4)');
    E(62, 116, 21, 16, '#f3eee4'); E(140, 119, 23, 17, '#f3eee4');
    g.strokeStyle = 'rgba(176,74,74,.6)'; g.lineWidth = 0.8; g.beginPath();
    [[44, 112, 54, 114], [50, 124, 59, 120], [152, 110, 143, 114], [156, 124, 146, 121], [80, 114, 72, 115]].forEach(l => { g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); });
    g.stroke();
    const px = st.px || 0, py = st.py || 0;
    E(62 + px, 116 + py, 4.2, 4.2, '#000'); E(140 + px, 119 + py, 4.6, 4.6, '#000');
    if (st.lidL) E(62, 116, 25, 20, '#d5c8b4');
    if (st.lidR) E(140, 119, 27, 21, '#d2c4af');
    E(96, 160, 2.2, 4, 'rgba(90,76,64,.8)'); E(106, 160, 2.2, 4, 'rgba(90,76,64,.8)');
    g.strokeStyle = 'rgba(107,93,82,.7)'; g.lineWidth = 1.5; g.beginPath();
    g.moveTo(36, 170); g.quadraticCurveTo(30, 190, 44, 204); g.moveTo(166, 168); g.quadraticCurveTo(172, 190, 158, 202); g.stroke();
    g.save();
    g.translate(100, 178); g.scale(st.grin || 1, st.jaw || 1); g.translate(-100, -178);
    g.fillStyle = '#1a0505'; g.beginPath(); g.moveTo(42, 178); g.quadraticCurveTo(100, 214, 160, 176); g.quadraticCurveTo(100, 252, 42, 178); g.closePath(); g.fill();
    g.strokeStyle = '#f4efe6'; g.setLineDash([2.6, 1.4]); g.lineWidth = 7;
    g.beginPath(); g.moveTo(60, 188); g.quadraticCurveTo(100, 217, 146, 186); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(62, 186); g.quadraticCurveTo(100, 236, 144, 185); g.stroke();
    g.setLineDash([]); g.restore();
  };

  H.makeDemonView = function (scene) {
    const grp = new THREE.Group();
    const dark = new THREE.MeshLambertMaterial({ color: 0x0c0c0e });
    const box = (w, h, d, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark); m.position.set(x, y, z); (parent || grp).add(m); return m; };
    box(0.56, 0.85, 0.3, 0, 1.05, 0);            // torso
    box(0.2, 0.62, 0.2, -0.14, 0.31, 0);         // legs
    box(0.2, 0.62, 0.2, 0.14, 0.31, 0);
    const mkArm = side => { const a = new THREE.Group(); a.position.set(side * 0.37, 1.45, 0); grp.add(a); box(0.09, 1.3, 0.09, 0, -0.62, 0, a); box(0.12, 0.2, 0.06, 0, -1.3, 0, a); return a; };
    const armL = mkArm(-1), armR = mkArm(1);    // arms nearly reach the floor

    const head = new THREE.Group(); head.position.set(0, 1.68, -0.04); grp.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), dark); skull.scale.set(1, 1.25, 0.9); head.add(skull);
    // face canvas
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 260;
    const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter;
    const faceMat = new THREE.MeshLambertMaterial({ map: tex, color: 0x9a9a9a, emissive: 0x262626, emissiveMap: tex, transparent: true, alphaTest: 0.4 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.52), faceMat);
    face.position.set(0, -0.01, -0.235); face.rotation.y = Math.PI; head.add(face); // local -z is "forward"
    // faint red menace light (warns you it's close)
    const glow = new THREE.PointLight(0xff1a1a, 0.55, 5, 1.6); glow.position.set(0, 1.4, 0); grp.add(glow);
    scene.add(grp);

    const V = { grp, head, armL, armR, glow, g, tex, key: '', t: 0, headYaw: 0,
      lidLT: 1.5, lidRT: 3, lidLOpen: 0, lidROpen: 0, talkT: 2, talkLeft: 0, jaw: 1, jawT: 0, hideFace: false };
    return V;
  };

  // per frame. d = demon logic state, P = player
  H.updateDemonView = function (V, d, P, dt) {
    V.t += dt;
    V.grp.position.set(d.x, 0, d.z);
    V.grp.rotation.y = d.yaw;
    // sway / walk
    const w = d.moving ? Math.sin(d.stride * 3.2) : 0, amp = d.state === 'chase' ? 0.8 : 0.45;
    V.armL.rotation.x = w * amp * 0.6 + Math.sin(V.t * 0.8) * 0.04;
    V.armR.rotation.x = -w * amp * 0.6 + Math.sin(V.t * 0.8 + 1) * 0.04;
    const chk = d.state === 'check' && d.checkPhase === 'look';
    V.grp.children[0].rotation.x = chk ? 0.55 : d.state === 'chase' ? 0.18 : 0.06; // torso hunch / lean into the spot
    if (chk && d.opened) { V.armR.rotation.x = -1.25; V.armL.rotation.x = -0.5; }
    // head watches the player (turns past natural limits when close)
    const dx = P.x - d.x, dz = P.z - d.z, dist = Math.hypot(dx, dz);
    const rel = H.angDiff(Math.atan2(-dx, -dz), d.yaw);
    const watching = dist < 14 && (d.sees || dist < 5);
    const goal = watching ? Math.max(-2.7, Math.min(2.7, rel)) : 0;
    V.headYaw += (goal - V.headYaw) * Math.min(1, dt * (watching ? 5 : 1.5));
    V.head.rotation.y = V.headYaw;
    V.head.rotation.z = Math.sin(V.t * 0.6) * 0.1 + (watching ? 0.22 : 0); // tilt
    // face animation: blinking out of sync, silent talking, pupils tracking
    V.lidLT -= dt; V.lidRT -= dt; V.talkT -= dt;
    if (V.lidLT <= 0) { V.lidLOpen = V.lidLOpen > 0 ? 0 : 0; V.lidLClose = 0.12; V.lidLT = 3 + Math.random() * 4; }
    if (V.lidRT <= 0) { V.lidRClose = Math.random() < 0.3 ? 1.1 : 0.14; V.lidRT = 4 + Math.random() * 5; }
    V.lidLClose = Math.max(0, (V.lidLClose || 0) - dt); V.lidRClose = Math.max(0, (V.lidRClose || 0) - dt);
    if (V.talkT <= 0 && V.talkLeft <= 0) { V.talkLeft = 0.6 + Math.random() * 1.2; V.talkT = 2 + Math.random() * 4; }
    if (V.talkLeft > 0) {
      V.talkLeft -= dt; V.jawT -= dt;
      if (V.jawT <= 0) { V.jaw = Math.random() < 0.5 ? 1 : 1.35 + Math.random() * 0.4; V.jawT = 0.08 + Math.random() * 0.14; }
    } else V.jaw = 1;
    const grin = 1 + 0.06 * Math.sin(V.t * 0.9);
    const px = Math.max(-7, Math.min(7, H.angDiff(Math.atan2(-dx, -dz), d.yaw + V.headYaw) * -9));
    const st = { lidL: V.lidLClose > 0, lidR: V.lidRClose > 0, jaw: Math.round(V.jaw * 10) / 10, grin: Math.round(grin * 50) / 50, px: Math.round(px), py: 0 };
    const key = [st.lidL, st.lidR, st.jaw, st.grin, st.px].join();
    if (key !== V.key) { V.key = key; H.drawFace(V.g, st); V.tex.needsUpdate = true; }
    // glow stronger when it's hunting
    V.glow.intensity = d.state === 'chase' ? 1.1 : 0.45;
  };
})(window.H = window.H || {});
