/* House loop: low-res renderer, pointer lock, flashlight, clock, HUD, audio, demon AI + catch/retry. */
(function (H) {
  const RES = 3; // render at 1/3 resolution, upscaled with nearest-neighbour => PS1 look
  const q = new URLSearchParams(location.search);
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040405);
  scene.fog = new THREE.FogExp2(0x040405, 0.14);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 40);
  camera.rotation.order = 'YXZ';
  scene.add(camera);
  H.buildWorld(scene);
  H.addSigns(scene);

  // flashlight
  const flash = new THREE.SpotLight(0xfff0cf, 2.6, 18, 0.5, 0.55, 1.4);
  flash.position.set(0, 0, 0); camera.add(flash);
  flash.target.position.set(0, 0, -5); camera.add(flash.target);

  const P = H.makePlayer();
  const G = H.G = { scene, camera, renderer, player: P, flashOn: true, minutes: 18 * 60, over: false, caught: false, menace: 0, t: 0 };
  const GRACE = q.has('grace') ? parseFloat(q.get('grace')) : 15; // seconds before the demon starts hunting
  const demonOff = q.get('demon') === 'off';
  if (q.get('pos')) { const [x, z, yaw, pitch] = q.get('pos').split(',').map(Number); P.x = x; P.z = z; P.yaw = yaw || 0; P.pitch = pitch || 0; }

  // demon
  const spawn = H.farthestWaypoint(P.x, P.z);
  const D = H.demon = H.makeDemon(spawn[0], spawn[1]);
  if (q.get('dpos')) { const [x, z, yaw] = q.get('dpos').split(',').map(Number); D.x = x; D.z = z; D.yaw = yaw || 0; }
  const DV = H.makeDemonView(scene);
  DV.grp.visible = !demonOff;

  function resize() {
    const w = Math.max(160, Math.floor(innerWidth / RES)), h = Math.max(90, Math.floor(innerHeight / RES));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ---- input ----
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyF' && !e.repeat) { G.flashOn = !G.flashOn; flash.visible = G.flashOn; click(); }
    if (e.code === 'F3') { e.preventDefault(); document.getElementById('dbg').hidden = !document.getElementById('dbg').hidden; }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  const overlay = document.getElementById('start');
  let locked = false;
  const noLock = q.has('nolock');
  if (noLock) overlay.hidden = true;
  overlay.addEventListener('click', () => { canvas.requestPointerLock && canvas.requestPointerLock(); getAC(); });
  canvas.addEventListener('click', () => { if (!locked && !noLock && !G.caught) canvas.requestPointerLock && canvas.requestPointerLock(); });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    overlay.hidden = locked || G.over || G.caught || H.menuOpen;
  });
  document.addEventListener('mousemove', e => {
    if (!locked) return;
    P.yaw -= e.movementX * 0.0022;
    P.pitch = Math.max(-1.4, Math.min(1.4, P.pitch - e.movementY * 0.0022));
  });

  // ---- audio ----
  let AC = null;
  function getAC() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
  function tone(f, d, type, v) { const a = getAC(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(a.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.stop(a.currentTime + d); }
  function noise(d, v) { const a = getAC(); if (!a) return; const n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(), g = a.createGain(); g.gain.value = v; s.buffer = b; s.connect(g); g.connect(a.destination); s.start(); }
  function click() { tone(900, 0.04, 'square', 0.04); }
  function step(vol, lowpass) {
    const a = getAC(); if (!a) return;
    const n = Math.floor(a.sampleRate * 0.09), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass; g.gain.value = vol;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  const thump = v => { tone(55, 0.18, 'sine', 0.25 * v); setTimeout(() => tone(48, 0.22, 'sine', 0.2 * v), 170); };
  function growl() { tone(48, 1.0, 'sawtooth', 0.09); tone(71, 0.8, 'sawtooth', 0.05); noise(0.5, 0.05); }

  // ---- HUD / clock ----
  const clockEl = document.getElementById('clock'), roomEl = document.getElementById('room'), dbg = document.getElementById('dbg');
  const alertEl = document.getElementById('alert'), caughtEl = document.getElementById('caught'), jc = document.getElementById('jcan');
  const SPEED = parseFloat(q.get('speed') || '1');
  const F = H.FLAGS; G.flags = F;
  const fmt = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

  // ---- catch / retry ----
  function onCaught() {
    G.caught = true;
    document.exitPointerLock && document.exitPointerLock();
    // face fills the screen
    const jg = jc.getContext('2d'); jg.setTransform(2, 0, 0, 2, 0, 0);
    H.drawFace(jg, { jaw: 1.7, grin: 1.12, lidL: false, lidR: false, px: 0, py: 0 });
    caughtEl.className = 'show';
    caughtEl.querySelector('.msg').hidden = true;
    noise(0.6, 0.3); tone(40, 0.7, 'sawtooth', 0.18); tone(95, 0.5, 'square', 0.08);
    setTimeout(() => { caughtEl.className = 'show done'; const m = caughtEl.querySelector('.msg'); m.hidden = false; m.querySelector('b').textContent = fmt(Math.floor(G.minutes / 60) * 60); }, 1500);
  }
  function retry() {
    if (!G.caught) return;
    G.minutes = Math.floor(G.minutes / 60) * 60; // checkpoint = start of the current hour
    G.t = Math.max(0, GRACE - 8);
    Object.assign(P, { x: H.START.x, z: H.START.z, yaw: H.START.yaw, pitch: 0, noise: 0, crouch: false, sprint: false, stride: 0 });
    const sp = H.farthestWaypoint(P.x, P.z);
    Object.assign(D, H.makeDemon(sp[0], sp[1]));
    G.caught = false; caughtEl.className = '';
    if (!noLock) canvas.requestPointerLock && canvas.requestPointerLock();
  }
  caughtEl.addEventListener('click', () => { if (caughtEl.classList.contains('done')) retry(); });
  addEventListener('keydown', e => { if (G.caught && e.code === 'Enter' && caughtEl.classList.contains('done')) retry(); });
  H.retry = retry;
  H.applyFlags = () => { H.ambient.intensity = F.fullbright ? 4 : 1; scene.fog.density = F.fullbright ? 0.03 : 0.14; };
  H.api = { P, D, DV, G, flash, retry, onCaught, camera, scene, renderer, canvas, fmt, spawnFar: () => H.farthestWaypoint(P.x, P.z), resetDemon: (x, z) => Object.assign(D, H.makeDemon(x, z)) };
  H.applyFlags();

  // ---- main loop ----
  let last = performance.now(), hb = 0, dStep = 0;
  function stepGame(dt) {
    const running = !G.over && !G.caught && (locked || noLock) && (!H.menuOpen || F.runInMenu);
    P.noclip = F.noclip; P.speedMul = F.playerSpeed;
    if (running) {
      H.updatePlayer(P, dt, keys);
      if (P.stepped) step(P.crouch ? 0.05 : P.sprint ? 0.32 : 0.16, 380 + Math.random() * 120);
      if (!F.freezeTime) G.minutes += dt * SPEED * F.timeScale;
      G.t += dt;
      G.menace = Math.max(0, Math.min(1, (G.minutes - 18 * 60) / 360));
      if (G.minutes >= 24 * 60) {
        G.over = true; document.exitPointerLock && document.exitPointerLock();
        overlay.hidden = false;
        overlay.innerHTML = '<h1>MIDNIGHT</h1><p>The contract lapses. Something leaves the house, slowly.</p><p class="dim">(placeholder ending)</p>';
      }
      if (!demonOff && !F.freezeDemon && G.t > (F.skipGrace ? 0 : GRACE)) {
        const res = H.updateDemon(D, dt, P, G);
        if (D.justAlerted) growl();
        if (res === 'caught') { if (F.god) H.devToast('God mode: the demon caught you', 2000); else onCaught(); }
        // demon footsteps: heavy, louder when close and when it has line of sight
        if (D.moving) {
          const stride = D.state === 'chase' ? 1.3 : 0.95;
          if (Math.floor(D.stride / stride) !== Math.floor(dStep / stride)) {
            const v = Math.min(0.5, 1 / (D.dist * 0.5 + 1)) * (D.sees ? 1 : 0.6);
            step(v, 160); tone(62, 0.12, 'sine', v * 0.35);
          }
          dStep = D.stride;
        }
        // heartbeat near the demon
        const near = D.state === 'chase' ? 9 : 6;
        if (D.dist < near) { hb -= dt; if (hb <= 0) { thump(0.5 + (1 - D.dist / near) * 0.8); hb = 0.35 + 0.7 * (D.dist / near); } }
      }
    }
  }
  H.advance = (secs, hz) => { hz = hz || 30; for (let i = 0; i < secs * hz && !G.caught && !G.over; i++) stepGame(1 / hz); };

  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    stepGame(dt);
    DV.grp.visible = !demonOff && !F.hideDemon;
    H.updateDemonView(DV, D, P, dt);
    // camera
    const bobY = P.moving ? Math.sin(P.bob) * (P.sprint ? 0.045 : 0.025) : 0;
    camera.position.set(P.x, P.eye + bobY, P.z);
    camera.rotation.y = P.yaw; camera.rotation.x = P.pitch;
    // flashlight flickers when the demon is near
    if (G.flashOn) {
      const nearF = !demonOff && D.dist < 7 ? (1 - D.dist / 7) * 0.08 : 0.004;
      flash.intensity = 2.6 * (!F.noFlicker && Math.random() < nearF ? 0.2 : 1);
    }
    renderer.render(scene, camera);
    if (H.devFrame) H.devFrame(now);
    // alert vignette: red pulse while hunted, faint while it is noticing you
    const a = D.state === 'chase' ? 0.55 + 0.25 * Math.sin(now / 120) : Math.min(0.45, D.awareness * 0.45);
    alertEl.style.opacity = G.caught ? 0 : a.toFixed(2);
    clockEl.textContent = fmt(G.minutes);
    roomEl.textContent = H.roomAt(P.x, P.z);
    if (!dbg.hidden) dbg.textContent = 'x ' + P.x.toFixed(2) + '  z ' + P.z.toFixed(2) + '\nnoise ' + P.noise.toFixed(1) + (P.crouch ? ' crouch' : P.sprint ? ' sprint' : '') +
      '\ndemon ' + D.state + '  dist ' + D.dist.toFixed(1) + '\naware ' + D.awareness.toFixed(2) + (D.sees ? ' SEES' : '') + (D.heard ? ' HEARS' : '') + '\ngrace ' + Math.max(0, GRACE - G.t).toFixed(0) + 's';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.H = window.H || {});
