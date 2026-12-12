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
  H.initTools(scene);
  H.initWork(scene); H.work.syncText();

  // flashlight
  const flash = new THREE.SpotLight(0xfff0cf, 2.6, 18, 0.5, 0.55, 1.4);
  flash.position.set(0, 0, 0); camera.add(flash);
  flash.target.position.set(0, 0, -5); camera.add(flash.target);

  const P = H.makePlayer();
  const G = H.G = { scene, camera, renderer, player: P, flashOn: true, minutes: 18 * 60, over: false, caught: false, menace: 0, t: 0 };
  const graceSec = () => q.has('grace') ? parseFloat(q.get('grace')) : (F.grace === undefined ? 15 : F.grace); // seconds before the demon starts hunting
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
    if (e.code === 'KeyE' && !e.repeat) interact(); // E still works as an alternative to the mouse
    if (!e.repeat && !G.caught && !G.over && !H.menuOpen) {
      if (e.code === 'KeyR') H.throwDuck(P);
      if (e.code === 'KeyT') H.placeSalt(P);
      if (e.code === 'KeyV') H.drinkCoffee(P);
    }
    if (e.code === 'KeyF' && !e.repeat && !P.hidden) { G.flashOn = !G.flashOn; flash.visible = G.flashOn; click(); }
    // Esc: resume if paused, else pause. (While the mouse is locked the browser takes Esc and unlocks: pointerlockchange pauses.)
    // Ignored right after W.stand(), which also handles Esc at the PC.
    if (e.code === 'Escape' && !e.repeat && !H.work.seated && !(H.work.standAt && performance.now() - H.work.standAt < 300)) { H.setPaused(!H.paused); }
    if (e.code === 'F3') { e.preventDefault(); document.getElementById('dbg').hidden = !document.getElementById('dbg').hidden; }
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  // left mouse button = interact: hide / leave a hiding spot, open doors, switches, pick things up
  function interact() { if (G.caught || G.over || H.menuOpen || H.work.seated) return; if (H.work.nearDesk(P)) { H.work.sit(); return; } if (P.hidden || H.nearSpot(P) || !H.toolInteract(P)) H.tryHide(); }
  addEventListener('mousedown', e => { if (e.button === 0 && (locked || noLock) && !(e.target.closest && e.target.closest('#dev'))) interact(); });
  const overlay = document.getElementById('start');
  let locked = false;
  const noLock = q.has('nolock');
  if (noLock) overlay.hidden = true;
  H.playing = noLock; // the game has started (we have had the mouse): Esc / losing the mouse then opens the pause menu
  // ---- pause (Esc): freezes the clock, demon, work phase and audio clock; the render keeps going ----
  const PAUSE = RTOPause.create({ onResume: () => H.setPaused(false) });
  H.paused = false;
  H.setPaused = function (v) {
    if (v === H.paused) return;
    if (v && (G.caught || G.over || H.menuOpen || H.work.seated || !H.playing)) return;
    H.paused = v;
    if (v) {
      for (const k in keys) keys[k] = false;
      document.exitPointerLock && document.exitPointerLock();
      overlay.hidden = true; PAUSE.open();
    } else {
      PAUSE.close(); getAC();
      // Esc is not a user gesture for pointer lock: if the browser refuses, the 'click to resume' screen takes over
      if (!noLock && canvas.requestPointerLock) { overlay.hidden = false; canvas.requestPointerLock(); }
    }
  };
  overlay.addEventListener('click', () => { if (G.over) return; canvas.requestPointerLock && canvas.requestPointerLock(); getAC(); });
  canvas.addEventListener('click', () => { if (!locked && !noLock && !G.caught) canvas.requestPointerLock && canvas.requestPointerLock(); });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked) H.playing = true;
    if (G.over) return; // the ending card stays up (releasing the mouse at midnight fires this event after the card is shown)
    overlay.hidden = locked || G.caught || H.menuOpen || H.work.seated || H.paused;
    // mouse lost mid-game (Esc, alt-tab): pause instead of the bare 'click to enter' screen
    if (!locked && H.playing && !H.paused) H.setPaused(true);
  });
  document.addEventListener('mousemove', e => {
    if (!locked) return;
    if (P.hidden) { const a = P.peekAmt || 0, yl = 0.18 + 0.42 * a, pl = 0.1 + 0.2 * a; P.hy = Math.max(-yl, Math.min(yl, P.hy - e.movementX * 0.0022)); P.hp = Math.max(-pl, Math.min(pl, P.hp - e.movementY * 0.0022)); return; }
    P.yaw -= e.movementX * 0.0022;
    P.pitch = Math.max(-1.4, Math.min(1.4, P.pitch - e.movementY * 0.0022));
  });

  // ---- audio ----
  let AC = null;
  function getAC() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; }
  // master bus: everything goes through a low-pass so the world can be muffled (hiding), plus optional stereo pan for positional sounds
  let BUSN = null, panNow = null;
  function bus(a) { if (!BUSN) { const g = a.createGain(), f = a.createBiquadFilter(); g.gain.value = RTOSettings.get().mute ? 0 : 1; f.type = 'lowpass'; f.frequency.value = 18000; g.connect(f); f.connect(a.destination); BUSN = { g, f }; } return BUSN.g; }
  function out(a) { const b = bus(a); if (panNow === null || !a.createStereoPanner) return b; const p = a.createStereoPanner(); p.pan.value = panNow; p.connect(b); return p; }
  const panOf = (x, z) => -Math.sin(H.angDiff(Math.atan2(-(x - P.x), -(z - P.z)), P.yaw));
  const at = (x, z, fn) => { panNow = Math.max(-1, Math.min(1, panOf(x, z))); try { fn(); } finally { panNow = null; } };
  function tone(f, d, type, v) { const a = getAC(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(out(a)); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.stop(a.currentTime + d); }
  function noise(d, v) { const a = getAC(); if (!a) return; const n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(), g = a.createGain(); g.gain.value = v; s.buffer = b; s.connect(g); g.connect(out(a)); s.start(); }
  function click() { tone(900, 0.04, 'square', 0.04); }
  function step(vol, lowpass, mul) {
    const a = getAC(); if (!a) return;
    const n = Math.floor(a.sampleRate * 0.09), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass; g.gain.value = vol * (mul || 1);
    s.buffer = b; s.connect(f); f.connect(g); g.connect(out(a)); s.start();
  }
  const thump = v => { tone(55, 0.18, 'sine', 0.25 * v); setTimeout(() => tone(48, 0.22, 'sine', 0.2 * v), 170); };
  function creak(v) { const a = getAC(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(190, a.currentTime); o.frequency.linearRampToValueAtTime(85, a.currentTime + 0.45); g.gain.setValueAtTime(0.06 * (v === undefined ? 1 : v), a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.5); o.connect(g); g.connect(out(a)); o.start(); o.stop(a.currentTime + 0.5); }
  H.creak = creak;
  // tool sounds; 'At' variants fade with distance from the player
  const vAt = (x, z) => Math.min(1, 5 / (Math.hypot(x - P.x, z - P.z) + 3));
  H.sfx = {
    click, creak: v => creak(v),
    creakAt: (x, z, m) => at(x, z, () => creak(vAt(x, z) * (m === undefined ? 1 : m))),
    squeakAt: (x, z) => { const v = vAt(x, z); at(x, z, () => tone(1500, 0.07, 'square', 0.06 * v)); setTimeout(() => at(x, z, () => tone(2000, 0.09, 'square', 0.05 * v)), 70); },
    smash: () => { noise(0.25, 0.18); tone(120, 0.15, 'square', 0.08); },
    throwSound: () => noise(0.12, 0.06),
    footsteps: (n, v) => { const p = Math.random() * 1.6 - 0.8; for (let i = 0; i < n; i++) setTimeout(() => { panNow = p; step(v, 150); tone(58, 0.14, 'sine', v * 0.4); panNow = null; }, i * 560); },
    thump: v => thump(v === undefined ? 0.6 : v),
    // footsteps coming closer behind you, then they stop
    approach: (n, v) => { for (let i = 0; i < n; i++) setTimeout(() => { const k = v * (1 + i * 0.7); step(k, 140); tone(55, 0.16, 'sine', k * 0.5); }, i * 620); },
    // breath-like noise passing behind you from one ear to the other
    sweep: (v, dir) => {
      const a = getAC(); if (!a) return;
      const n = Math.floor(a.sampleRate * 1.6), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); let last = 0;
      for (let i = 0; i < n; i++) { last = last * 0.92 + (Math.random() * 2 - 1) * 0.3; c[i] = last * Math.sin(Math.PI * i / n); }
      const s = a.createBufferSource(), g = a.createGain(), p = a.createStereoPanner ? a.createStereoPanner() : null;
      g.gain.value = 0.06 * v; s.buffer = b; s.connect(g);
      if (p) { p.pan.setValueAtTime(-dir, a.currentTime); p.pan.linearRampToValueAtTime(dir, a.currentTime + 1.6); g.connect(p); p.connect(bus(a)); } else g.connect(bus(a));
      s.start();
    },
    whisper: v => { noise(0.9, 0.025 * v); tone(220, 0.6, 'sine', 0.012 * v); },
    pick: () => { tone(660, 0.06, 'triangle', 0.06); setTimeout(() => tone(990, 0.08, 'triangle', 0.05), 60); }
  };
  function growl() { tone(48, 1.0, 'sawtooth', 0.09); tone(71, 0.8, 'sawtooth', 0.05); noise(0.5, 0.05); }

  // ---- ambience: room tone / drone that follows menace + chase, house creaks, muffling when hidden, breathing ----
  const AMB = { t: 0, creakT: 14, breathT: 0, chaseT: 0, g: null, started: false };
  function ambStart() {
    const a = getAC(); if (!a || AMB.started) return; AMB.started = true;
    const g = AMB.g = a.createGain(); g.gain.value = 0; g.connect(bus(a));
    [41, 61.5, 82.3].forEach((f, i) => { const o = a.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f + (i ? 0.3 * i : 0); const og = a.createGain(); og.gain.value = [1, 0.7, 0.25][i]; o.connect(og); og.connect(g); o.start(); });
    const n = a.sampleRate * 2, b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { last = last * 0.985 + (Math.random() * 2 - 1) * 0.12; c[i] = last; }
    const ns = a.createBufferSource(); ns.buffer = b; ns.loop = true; const nf = a.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 260; ns.connect(nf); nf.connect(g); ns.start();
  }
  function audioFrame(dt) {
    const a = AC; if (!a) { if (locked || noLock) ambStart(); return; }
    if (!AMB.started) ambStart();
    const night = H.work.phase === 'night', ch = D.state === 'chase' && night && !demonOff;
    const tgt = !night ? 0.012 : 0.02 + 0.05 * G.menace + (ch ? 0.05 : 0) + (!demonOff && D.dist < 6 ? 0.02 * (1 - D.dist / 6) : 0);
    if (AMB.g) AMB.g.gain.value += (tgt - AMB.g.gain.value) * Math.min(1, dt * 1.5);
    // muffled world when hiding, a little when seated
    const lp = P.hidden ? 450 : H.work.seated ? 5000 : 18000;
    if (BUSN) BUSN.f.frequency.value += (lp - BUSN.f.frequency.value) * Math.min(1, dt * 6);
    // old house settling
    AMB.creakT -= dt; if (AMB.creakT <= 0) { AMB.creakT = 12 + Math.random() * 20; creak(0.12 + Math.random() * 0.12); if (Math.random() < 0.4) setTimeout(() => thump(0.15), 500); }
    // chase: dissonant pulse that speeds up as it closes in
    if (ch) { AMB.chaseT -= dt; if (AMB.chaseT <= 0) { AMB.chaseT = 0.35 + 0.5 * Math.min(1, D.dist / 12); tone(233, 0.22, 'sawtooth', 0.035); tone(247, 0.22, 'sawtooth', 0.03); } } else AMB.chaseT = 0;
    // your own breathing while hiding; ragged and loud when low on air
    if (P.hidden) { AMB.breathT -= dt; if (AMB.breathT <= 0) { const low = P.breath < 35; AMB.breathT = low ? 0.9 : 2.6; noise(low ? 0.5 : 0.7, low ? 0.07 : 0.025); } }
  }

  // ---- HUD / clock ----
  const clockEl = document.getElementById('clock'), roomEl = document.getElementById('room'), dbg = document.getElementById('dbg');
  const alertEl = document.getElementById('alert'), caughtEl = document.getElementById('caught'), jc = document.getElementById('jcan');
  const promptEl = document.getElementById('prompt'), breathEl = document.getElementById('breath'), breathFill = breathEl.firstElementChild;
  const slatsEl = document.getElementById('slats'), invEl = document.getElementById('inv');
  const SPEED = parseFloat(q.get('speed') || '1');
  const F = H.FLAGS; G.flags = F;
  const fmt = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');

  // ---- catch / retry ----
  function onCaught(title) {
    G.caught = true; G.catches = (G.catches || 0) + 1;
    document.exitPointerLock && document.exitPointerLock();
    // face fills the screen
    const jg = jc.getContext('2d'); jg.setTransform(2, 0, 0, 2, 0, 0);
    H.drawFace(jg, { jaw: 1.7, grin: 1.12, lidL: false, lidR: false, px: 0, py: 0 });
    caughtEl.className = 'show';
    caughtEl.querySelector('.msg').hidden = true;
    const k = H.RS ? 0.35 : 1; // reduced scares: quieter sting
    noise(0.6, 0.3 * k); tone(40, 0.7, 'sawtooth', 0.18 * k); tone(95, 0.5, 'square', 0.08 * k);
    setTimeout(() => { caughtEl.className = 'show done'; const m = caughtEl.querySelector('.msg'); m.hidden = false; m.querySelector('h1').textContent = title || 'CAUGHT'; m.querySelector('b').textContent = fmt(G.cp ? G.cp.minutes : Math.floor(G.minutes / 60) * 60); }, 1500);
  }
  function retry() {
    if (!G.caught) return;
    H.exitHide(true); P.breath = 100; H.resetTools();
    // back to the last checkpoint: the clock, where you were, what you carry, doors and lights as you left them
    const cp = G.cp || { minutes: Math.floor(G.minutes / 60) * 60, x: H.START.x, z: H.START.z, yaw: H.START.yaw };
    G.minutes = cp.minutes; G.cpPending = null;
    G.t = Math.max(0, graceSec() - 8);
    Object.assign(P, { x: cp.x, z: cp.z, yaw: cp.yaw, pitch: 0, noise: 0, crouch: false, sprint: false, stride: 0 });
    H.restoreTools(cp.tools);
    const sp = H.farthestWaypoint(P.x, P.z);
    Object.assign(D, H.makeDemon(sp[0], sp[1]));
    G.caught = false; caughtEl.className = '';
    if (!noLock) canvas.requestPointerLock && canvas.requestPointerLock();
  }
  caughtEl.addEventListener('click', () => { if (caughtEl.classList.contains('done')) retry(); });
  addEventListener('keydown', e => { if (G.caught && e.code === 'Enter' && caughtEl.classList.contains('done')) retry(); });
  H.retry = retry;
  // while hiding your eyes adjust to the dark: a bit more ambient light and less fog so you can watch the demon through the gaps
  H.applyFlags = () => { const hid = P.hidden && !F.fullbright; H.ambient.intensity = F.fullbright ? 4 : hid ? 2.6 : 1; scene.fog.density = F.fullbright ? 0.03 : hid ? 0.07 : 0.14; };
  // after leaving the PC the mouse is free; if the browser would not re-lock it, ask for a click instead of leaving the player stuck
  function resume() { setTimeout(() => { if (!locked && !noLock && !G.over && !G.caught && !H.work.seated) overlay.hidden = false; }, 250); }
  H.api = { resume, noLock, keys, P, D, DV, G, flash, retry, onCaught, camera, scene, renderer, canvas, fmt, spawnFar: () => H.farthestWaypoint(P.x, P.z), resetDemon: (x, z) => Object.assign(D, H.makeDemon(x, z)) };
  H.applyFlags();

  // ---- settings shared with index.html: mute, reduced scares, difficulty. The PC iframe gets them over postMessage. ----
  function applySettings(s) {
    H.RS = !!s.reducedScares;
    document.body.classList.toggle('rs', H.RS);
    if (BUSN) BUSN.g.gain.value = s.mute ? 0 : 1;
    if (s.difficulty && s.difficulty !== F.diff && H.setDifficulty) H.setDifficulty(s.difficulty);
    if (H.work.relay) H.work.relay(s);
  }
  RTOSettings.onChange(applySettings);
  applySettings(RTOSettings.get());

  // ---- checkpoints: every full hour of the night (saved at the first calm moment) ----
  function takeCheckpoint(silent) {
    G.cp = { minutes: Math.floor(G.minutes / 60) * 60, x: P.x, z: P.z, yaw: P.yaw, tools: H.snapshotTools() };
    G.cpPending = null;
    if (!silent) { H.work.say('CHECKPOINT', fmt(G.cp.minutes), 2600); H.sfx.pick(); }
  }
  function checkpointTick() {
    if (H.work.phase !== 'night') return;
    const hr = Math.floor(G.minutes / 60);
    if (!G.cp || hr * 60 > G.cp.minutes) G.cpPending = hr * 60;
    // wait for a calm moment: not hiding, demon not hunting or close
    if (G.cpPending != null && !P.hidden && !H.work.seated && D.state !== 'chase' && D.state !== 'check' && (demonOff || D.dist > 6)) takeCheckpoint(!G.cp);
  }
  H.takeCheckpoint = takeCheckpoint;

  // ---- ending ----
  function showEnding() {
    const c = G.catches || 0, mins = Math.floor((G.real || 0) / 60), secs = Math.floor((G.real || 0) % 60);
    const rank = c === 0 ? 'Untouched' : c <= 2 ? 'Close calls' : c <= 5 ? 'Barely made it' : 'Held together by spite';
    const day = H.work.day ? 'Job hunt: ' + H.work.day + ' day' + (H.work.day > 1 ? 's' : '') + '<br>' : '';
    overlay.hidden = false; overlay.style.cursor = 'default';
    overlay.innerHTML = '<h1 style="color:#d9c27a">MIDNIGHT</h1><p>The clock strikes twelve. The contract lapses.</p>' +
      '<p>Down the hall, something takes off its lanyard and sets it on the counter.<br>The front door opens by itself. It does not look back.</p>' +
      '<p>You are alone in the house, for the first time in a long while.<br><b>Remote. Per your last email.</b></p>' +
      '<p class="dim" style="line-height:1.8">' + day + 'Caught: ' + c + ' time' + (c === 1 ? '' : 's') + '<br>Night took ' + mins + 'm ' + secs + 's<br>Rank: <b style="color:#e8dfc4">' + rank + '</b></p>' +
      '<button id="again" style="margin-top:10px;background:#d9c27a;border:0;color:#000;font:inherit;padding:8px 22px;border-radius:4px;cursor:pointer">Play again</button>';
    overlay.querySelector('#again').addEventListener('click', e => { e.stopPropagation(); location.reload(); });
  }
  H.showEnding = showEnding;

  // ---- main loop ----
  let last = performance.now(), hb = 0, dStep = 0;
  function stepGame(dt) {
    const running = !G.over && !G.caught && (locked || noLock) && (!H.menuOpen || F.runInMenu);
    P.noclip = F.noclip; P.speedMul = F.playerSpeed;
    if (F.resign && H.work.phase === 'work') H.work.startNight(); // dev flag: skip the work phase
    if (!((locked || noLock) && !G.over && !G.caught) && H.work.seated) H.updateTools(dt, P, D, G); // doors keep moving while you work (mouse is free then)
    if (running) {
      if (P.hidden) {
        P.moving = false; P.stepped = false; P.noise = 0;
        // peek: hold Q to look out (silent, catch your breath; only the demon's eyes can find you). Narrow slice by default, wider arc while peeking (stays inside the furniture so nothing clips)
        P.peek = !!keys.KeyQ;
        P.peekAmt = (P.peekAmt || 0) + ((P.peek ? 1 : 0) - (P.peekAmt || 0)) * Math.min(1, dt * 7);
        const yl = 0.18 + 0.42 * P.peekAmt, pl = 0.1 + 0.2 * P.peekAmt;
        P.hy = Math.max(-yl, Math.min(yl, P.hy)); P.hp = Math.max(-pl, Math.min(pl, P.hp));
        P.prevPeek = P.peek;
      } else if (H.work.seated) { P.moving = false; P.stepped = false; P.noise = 0; P.peek = false; }
      else { P.peek = false; P.peekAmt = 0; P.prevPeek = false; H.updatePlayer(P, dt, keys); }
      H.updateBreath(P, D, F, dt);
      H.updateTools(dt, P, D, G);
      if (P.stepped) step(P.crouch ? 0.05 : P.sprint ? 0.32 : 0.16, 380 + Math.random() * 120);
      if (!F.freezeTime && H.work.phase === 'night') G.minutes += dt * SPEED * F.timeScale;
      if (H.work.phase === 'night') { G.t += dt; G.real = (G.real || 0) + dt; }
      G.menace = Math.max(0, Math.min(1, (G.minutes - 18 * 60) / 360));
      checkpointTick();
      if (G.minutes >= 24 * 60) {
        G.over = true; document.exitPointerLock && document.exitPointerLock();
        showEnding();
      }
      if (!demonOff && !F.freezeDemon && H.work.phase === 'night' && G.t > (F.skipGrace ? 0 : graceSec())) {
        const res = H.updateDemon(D, dt, P, G);
        if (D.justAlerted) growl();
        if (D.justOpened) H.creak();
        if (D.justDoor) { H.sfx.creakAt(D.justDoor.x, D.justDoor.z); D.justDoor = null; }
        if (res === 'caught' || res === 'found') {
          if (F.god) {
            H.devToast(res === 'found' ? 'God mode: it found you hiding' : 'God mode: the demon caught you', 2000);
            if (res === 'found') { D.state = 'search'; D.pause = 1.5; D.path = []; D.checkSpot = null; D.opened = false; }
          } else onCaught(res === 'found' ? 'FOUND' : 'CAUGHT');
        }
        // demon footsteps: heavy, louder when close and when it has line of sight
        if (D.moving) {
          const stride = D.state === 'chase' ? 1.3 : 0.95;
          if (Math.floor(D.stride / stride) !== Math.floor(dStep / stride)) {
            const v = Math.min(0.5, 1 / (D.dist * 0.5 + 1)) * (D.sees ? 1 : 0.6);
            at(D.x, D.z, () => { step(v, D.sees ? 190 : 110, D.sees ? 1 : 0.7); tone(62, 0.12, 'sine', v * 0.35); tone(38, 0.2, 'sine', v * 0.3); });
          }
          dStep = D.stride;
        }
        // heartbeat near the demon
        const near = D.state === 'chase' ? 9 : 6;
        if (D.dist < near) { hb -= dt; if (hb <= 0) { thump(0.5 + (1 - D.dist / near) * 0.8); hb = 0.35 + 0.7 * (D.dist / near); } }
      }
    }
  }
  H.advance = (secs, hz) => { hz = hz || 30; for (let i = 0; i < secs * hz && !G.caught && !G.over; i++) { stepGame(1 / hz); H.updateWork(1 / hz); } };

  function frame(now) {
    const dt = H.paused ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!H.paused) stepGame(dt); // paused: no clock, demon, work or ambience ticks (last is kept current, so no jump on resume)
    DV.grp.visible = !demonOff && !F.hideDemon && (H.work.phase === 'night' || H.work.actorOn());
    if (!H.paused) { H.updateWork(dt); audioFrame(dt); }
    if (!!P.hidden !== H._lastHid) { H._lastHid = !!P.hidden; H.applyFlags(); }
    H.updateDemonView(DV, D, P, dt);
    // camera
    const bobY = P.moving ? Math.sin(P.bob) * (P.sprint ? 0.045 : 0.025) : 0;
    if (H.work.seated) { const c = H.work.camPose(); camera.position.set(c.x, c.y, c.z); camera.rotation.y = c.yaw; camera.rotation.x = c.pitch; }
    else if (P.hidden && P.hideSpot) {
      const sp = P.hideSpot, shake = P.breath < 30 && !H.RS ? (Math.random() - 0.5) * 0.012 : 0; // no camera shake with reduced scares
      camera.position.set(sp.cam.x, sp.cam.y, sp.cam.z);
      camera.rotation.y = sp.yaw + P.hy + shake; camera.rotation.x = P.hp + Math.sin(now / 700) * 0.004 + shake;
    } else {
      camera.position.set(P.x, P.eye + bobY, P.z);
      camera.rotation.y = P.yaw; camera.rotation.x = P.pitch;
    }
    flash.visible = G.flashOn && !P.hidden && !H.work.seated; // no torch glare on the walls while you work at the desk
    // flashlight flickers when the demon is near
    if (G.flashOn) {
      const nearF = !demonOff && D.dist < 7 ? (1 - D.dist / 7) * 0.08 : 0.004;
      flash.intensity = 2.6 * (!F.noFlicker && Math.random() < nearF ? 0.2 : 1);
    }
    renderer.render(scene, camera);
    if (H.devFrame) H.devFrame(now);
    // alert vignette: red pulse while hunted, faint while it is noticing you
    const a = D.state === 'chase' ? (H.RS ? 0.4 : 0.55 + 0.25 * Math.sin(now / 120)) : Math.min(0.45, D.awareness * 0.45); // reduced: steady, no pulse
    alertEl.style.opacity = G.caught ? 0 : a.toFixed(2);
    // interaction prompt + breath bar
    let ptxt = '';
    if (!G.caught && !G.over && !H.menuOpen && (locked || noLock)) { if (P.hidden) ptxt = P.peek ? 'PEEKING: breathe, but it can see you' : '[Click] Leave  ·  hold [Q] to peek (silent, restores breath, but you can be seen)'; else if (H.work.nearDesk(P)) ptxt = '[Click] Sit at your PC'; else { const sp = H.nearSpot(P); if (sp) ptxt = '[Click] ' + sp.prompt; else { const it = H.interactTarget(P, D); if (it) ptxt = '[Click] ' + it.label; } } }
    promptEl.textContent = ptxt; promptEl.style.display = ptxt ? 'block' : 'none';
    breathEl.style.display = P.hidden ? 'block' : 'none';
    slatsEl.classList.toggle('peek', !!P.peek);
    if (P.hidden) { breathFill.style.width = P.breath + '%'; breathFill.style.background = P.breath < 30 ? '#ff4d5e' : '#8fb4d9'; }
    { const T = H.T; invEl.textContent = '[R] duck ' + T.duck + '   [T] salt ' + T.salt + '   [V] coffee ' + T.coffee + (T.coffeeT > 0 ? '   JITTERY ' + Math.ceil(T.coffeeT) + 's' : T.crashT > 0 ? '   crashing ' + Math.ceil(T.crashT) + 's' : ''); }
    clockEl.textContent = H.work.phase === 'work' ? 'WORK' : fmt(G.minutes);
    roomEl.textContent = H.roomAt(P.x, P.z);
    if (!dbg.hidden) dbg.textContent = 'x ' + P.x.toFixed(2) + '  z ' + P.z.toFixed(2) + '\nnoise ' + P.noise.toFixed(1) + (P.crouch ? ' crouch' : P.sprint ? ' sprint' : '') +
      '\ndemon ' + D.state + '  dist ' + D.dist.toFixed(1) + '\naware ' + D.awareness.toFixed(2) + (D.sees ? ' SEES' : '') + (D.heard ? ' HEARS' : '') + '\ngrace ' + Math.max(0, graceSec() - G.t).toFixed(0) + 's';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.H = window.H || {});
