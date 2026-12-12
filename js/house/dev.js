/* Dev / test menu: feature flags, hotkeys, teleports, time control, live minimap.
   Toggle with ` (backquote) or F2. Flags persist in localStorage. URL: ?flags=god,freezeTime,timeScale=20,minimap */
(function (H) {
  const DEFAULTS = {
    god: false, noclip: false, playerSpeed: 1,
    freezeTime: false, timeScale: 1, skipGrace: false,
    freezeDemon: false, hideDemon: false, blind: false, deaf: false, demonSpeed: 1,
    fullbright: false, noFlicker: false, minimap: false, runInMenu: false,
    hideSafe: false, peekSafe: false, infBreath: false, infItems: false, resign: false, spotRisk: 1, checkChance: 0.65,
    sightMul: 1, hearMul: 1, breathMul: 1, grace: 15, diff: 'normal'
  };
  // difficulty presets (normal = the original tuning)
  const DIFFS = {
    easy:   { demonSpeed: 0.85, sightMul: 0.8, hearMul: 0.8, grace: 25, spotRisk: 0.6, checkChance: 0.45, breathMul: 0.7 },
    normal: { demonSpeed: 1, sightMul: 1, hearMul: 1, grace: 15, spotRisk: 1, checkChance: 0.65, breathMul: 1 },
    hard:   { demonSpeed: 1.15, sightMul: 1.2, hearMul: 1.2, grace: 8, spotRisk: 1.3, checkChance: 0.85, breathMul: 1.3 }
  };
  const KEY = 'rtoHouseFlags';
  const F = H.FLAGS = Object.assign({}, DEFAULTS);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // accept a value only if it matches the type of the default; ignore everything else
  const coerce = (k, v) => {
    const t = typeof DEFAULTS[k];
    if (k === 'diff') return typeof v === 'string' && has(DIFFS, v) ? v : undefined;
    if (t === 'number') return typeof v === 'number' && isFinite(v) ? Math.max(-1e4, Math.min(1e4, v)) : undefined;
    if (t === 'boolean') return typeof v === 'boolean' ? v : undefined;
    return undefined;
  };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      Object.keys(o).forEach(k => { if (has(DEFAULTS, k)) { const v = coerce(k, o[k]); if (v !== undefined) F[k] = v; } });
    }
  } catch (e) {}
  // URL overrides: ?flags=god,timeScale=20
  const q = new URLSearchParams(location.search);
  (q.get('flags') || '').split(',').filter(Boolean).slice(0, 64).forEach(tok => {
    const [k, v] = tok.split('=');
    if (!has(DEFAULTS, k) || k === 'diff') return;
    if (typeof DEFAULTS[k] === 'number') { const n = coerce(k, parseFloat(v)); if (n !== undefined) F[k] = n; }
    else F[k] = v === undefined ? true : v !== '0' && v !== 'false';
  });
  { const d = q.get('diff'); if (typeof d === 'string' && has(DIFFS, d)) Object.assign(F, DIFFS[d], { diff: d }); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) {} };

  H.setDifficulty = function (name) {
    if (!DIFFS[name]) return;
    Object.assign(F, DIFFS[name], { diff: name }); save();
    if (typeof syncUI === 'function') syncUI();
    document.querySelectorAll('[data-pick]').forEach(b => b.classList.toggle('sel', b.dataset.pick === name));
    if (H.devToast) H.devToast('Difficulty: ' + name);
  };

  H.menuOpen = false;

  // ---- toast ----
  const toastEl = document.createElement('div');
  toastEl.style.cssText = 'position:fixed;left:50%;bottom:70px;transform:translateX(-50%);background:rgba(0,0,0,.75);border:1px solid #3a4560;padding:4px 12px;border-radius:5px;color:#e6edf8;z-index:300;pointer-events:none;display:none;font-size:13px';
  document.body.appendChild(toastEl);
  let toastT = 0, toastLast = 0;
  H.devToast = (msg, rate) => {
    const now = performance.now();
    if (rate && now - toastLast < rate) return;
    toastLast = now; toastEl.textContent = msg; toastEl.style.display = 'block';
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.style.display = 'none', 1400);
  };

  // ---- minimap ----
  const S = H.MAPNAME === 'arena' ? 9 : 11; // px per tile
  const mm = document.createElement('canvas'); mm.width = H.W * S; mm.height = H.H * S;
  mm.style.cssText = 'position:fixed;left:12px;bottom:44px;border:1px solid #3a4560;background:#000;z-index:60;opacity:.92;display:none;image-rendering:pixelated;pointer-events:none';
  document.body.appendChild(mm);
  const mg = mm.getContext('2d');
  const ROOMC = { o: '#4a4332', b: '#3a3848', k: '#3c423c', h: '#3a3730', t: '#35484c', l: '#443835', c: '#363636' };
  H.devFrame = function () {
    if (!H.api) return;
    mm.style.display = F.minimap ? 'block' : 'none';
    if (!F.minimap) return;
    const { P, D, G } = H.api;
    mg.clearRect(0, 0, mm.width, mm.height);
    for (let y = 0; y < H.H; y++) for (let x = 0; x < H.W; x++) {
      const c = H.tile(x, y), fl = H.floorChar(x, y);
      mg.fillStyle = H.SOLID[c] ? (c === '#' || c === 'E' ? '#12141a' : '#6a5a46') : ROOMC[fl] || '#222';
      mg.fillRect(x * S, y * S, S - 1, S - 1);
    }
    // hiding spots
    H.HIDES.forEach(sp => { mg.strokeStyle = D.checkSpot === sp ? '#ffd34d' : '#5aa0ff'; mg.lineWidth = 2; mg.strokeRect((sp.center.x - 0.8) * S, (sp.center.z - 0.8) * S, 1.6 * S, 1.6 * S); });
    // demon path
    if (D.path && D.path.length) {
      mg.strokeStyle = 'rgba(255,90,90,.8)'; mg.lineWidth = 1.5; mg.beginPath(); mg.moveTo(D.x * S, D.z * S);
      for (let i = D.pi; i < D.path.length; i++) mg.lineTo(D.path[i].x * S, D.path[i].z * S);
      mg.stroke();
    }
    // noise radius (euclid approx; real hearing follows walkable paths)
    if (P.noise > 0) { mg.strokeStyle = 'rgba(255,200,60,.7)'; mg.setLineDash([3, 3]); mg.beginPath(); mg.arc(P.x * S, P.z * S, P.noise * 13 * S, 0, 7); mg.stroke(); mg.setLineDash([]); }
    // demon cone (forward = (-sin yaw, -cos yaw)); range scales like the AI's sight
    const range = (G.flashOn ? 12 : 7) * (P.crouch ? 0.65 : 1) * (P.sprint ? 1.2 : 1);
    const da = Math.atan2(-Math.cos(D.yaw), -Math.sin(D.yaw));
    mg.fillStyle = D.state === 'chase' ? 'rgba(255,40,40,.28)' : 'rgba(255,170,60,.18)';
    mg.beginPath(); mg.moveTo(D.x * S, D.z * S); mg.arc(D.x * S, D.z * S, range * S, da - 1.0, da + 1.0); mg.closePath(); mg.fill();
    mg.fillStyle = '#ff3b3b'; mg.beginPath(); mg.arc(D.x * S, D.z * S, 4, 0, 7); mg.fill();
    // player + facing
    const pa = Math.atan2(-Math.cos(P.yaw), -Math.sin(P.yaw));
    mg.strokeStyle = '#7bd88f'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(P.x * S, P.z * S); mg.lineTo(P.x * S + Math.cos(pa) * 12, P.z * S + Math.sin(pa) * 12); mg.stroke();
    mg.fillStyle = D.sees ? '#fff' : '#7bd88f'; mg.beginPath(); mg.arc(P.x * S, P.z * S, 3.5, 0, 7); mg.fill();
    mg.fillStyle = '#fff'; mg.font = '10px monospace';
    mg.fillText((P.hidden ? 'HIDDEN br ' + P.breath.toFixed(0) + '  ' : '') + D.state + (D.checkSpot ? ':' + D.checkSpot.id : '') + (D.sees ? ' SEES' : '') + (D.heard ? ' HEARS' : '') + '  aw ' + D.awareness.toFixed(2), 4, 11);
  };

  // ---- menu ----
  const panel = document.createElement('div');
  panel.id = 'dev'; panel.hidden = true;
  panel.style.cssText = 'position:fixed;top:0;right:0;bottom:0;width:340px;background:rgba(10,12,18,.96);border-left:1px solid #3a4560;z-index:200;overflow:auto;padding:12px 14px;font-size:13px;color:#d7deea';
  const css = document.createElement('style');
  css.textContent = '#dev[hidden]{display:none}#dev h3{margin:12px 0 4px;color:#7aa8ff;font-size:12px;letter-spacing:1px;text-transform:uppercase}#dev label{display:flex;align-items:center;gap:8px;padding:2px 0;cursor:pointer}#dev label small{color:#6b7790;margin-left:auto}#dev button{font:inherit;color:inherit;background:#1c2230;border:1px solid #2a3245;border-radius:5px;padding:3px 8px;margin:2px 2px 2px 0;cursor:pointer}#dev button:hover{border-color:#60a5fa}#dev input[type=range]{flex:1}#dev .row{display:flex;align-items:center;gap:8px}#dev .hdr{display:flex;justify-content:space-between;align-items:center}';
  document.head.appendChild(css);

  const TOGGLES = [
    ['Player', [
      ['god', 'God mode (can\'t be caught)', '1'], ['noclip', 'Noclip (walk through walls)', '2'],
      ['hideSafe', 'Hiding is always safe (never found)', ''], ['peekSafe', 'Peeking is always safe', ''], ['infBreath', 'Infinite breath while hidden', '']]],
      ['Tools', [['infItems', 'Items are never used up', '']]],
    ['Phase', [['resign', 'Resign: skip the work phase (start the night)', '']]],
    ['Time', [['freezeTime', 'Freeze clock', '3'], ['skipGrace', 'No 15s demon grace period', '']]],
    ['Demon', [
      ['freezeDemon', 'Freeze demon AI', '4'], ['hideDemon', 'Hide demon model', ''], ['blind', 'Demon blind (no sight)', '5'], ['deaf', 'Demon deaf (no hearing)', '6']]],
    ['World / view', [
      ['fullbright', 'Fullbright (see everything)', '7'], ['noFlicker', 'No flashlight flicker', ''], ['minimap', 'Minimap + demon cone/path', '8'], ['runInMenu', 'Keep game running while menu open', '']]]
  ];
  const SLIDERS = [['playerSpeed', 'Player speed', 0.5, 3, 0.1], ['demonSpeed', 'Demon speed', 0.25, 2.5, 0.05],
    ['spotRisk', 'Hide: find chance x', 0, 2, 0.05], ['checkChance', 'Demon checks spots', 0, 1, 0.05],
    ['sightMul', 'Demon sight x', 0.4, 2, 0.05], ['hearMul', 'Demon hearing x', 0.4, 2, 0.05], ['breathMul', 'Breath drain x', 0.3, 2.5, 0.05], ['grace', 'Grace period (s)', 0, 60, 1]];
  const TIMES = [['timeScale', [1, 5, 20, 60]]];
  const ROOMS = H.MAPNAME === 'arena' ? { Center: [18.5, 14.5], 'North-west': [4.5, 3.5], 'North-east': [31.5, 3.5], 'South-west': [4.5, 22.5], 'South-east': [31.5, 22.5] } : { Office: [3.5, 4.5], Bedroom: [12.5, 4.5], Kitchen: [19.5, 3.5], Hall: [11.5, 7.5], Bathroom: [3.5, 12.5], Living: [11.5, 10.5], Storage: [19.5, 10.5], 'Front door': [2.5, 7.5], 'Wardrobe door': [20, 13.5, 0], 'Bed side': [10, 5.5, 0], 'Shower': [2, 12.5, 0] };

  function build() {
    let h = '<div class="hdr"><b>DEV MENU</b><span><small style="color:#6b7790">` / F2 to close</small> <button id="dv-close">✕</button></div></div>';
    TOGGLES.forEach(([title, items]) => {
      h += '<h3>' + title + '</h3>';
      items.forEach(([k, label, hot]) => { h += '<label><input type="checkbox" data-flag="' + k + '"> ' + label + (hot ? '<small>key ' + hot + '</small>' : '') + '</label>'; });
    });
    h += '<h3>Difficulty</h3>' + Object.keys(DIFFS).map(k => '<button data-diff="' + k + '">' + k + '</button>').join('') + '<small id="dv-diff" style="margin-left:8px;color:#6b7790"></small>';
    h += '<h3>Speeds</h3>';
    SLIDERS.forEach(([k, label, mn, mx, st]) => { h += '<div class="row"><span style="width:100px">' + label + '</span><input type="range" min="' + mn + '" max="' + mx + '" step="' + st + '" data-slider="' + k + '"><b data-val="' + k + '" style="width:36px;text-align:right"></b></div>'; });
    h += '<div class="row"><span style="width:100px">Time scale</span>' + TIMES[0][1].map(v => '<button data-ts="' + v + '">' + v + '×</button>').join('') + '</div>';
    h += '<h3>Jump to time</h3>' + [18, 20, 22, 23].map(t => '<button data-time="' + t * 60 + '">' + t + ':00</button>').join('') + '<button data-time="1425">23:45</button><button data-add="30">+30m</button>';
    h += '<h3>Teleport player</h3>' + Object.keys(ROOMS).map(r => '<button data-tp="' + r + '">' + r + '</button>').join('');
    h += '<h3>Demon</h3><button data-d="far">→ far from me</button><button data-d="near">→ near me (~6m)</button><button data-d="patrol">Force patrol</button><button data-d="chase">Force chase</button><button data-d="search">Force search</button><button data-d="check">Make it check a spot</button><button data-d="reset">Reset demon</button>';
    h += '<h3>Tools</h3><button data-r="items">Give items</button><button data-r="doors">Open all doors</button><button data-r="shut">Shut all doors</button><h3>Map</h3><button data-r="map-house">House</button><button data-r="map-arena">Open arena</button><h3>Phase</h3><button data-r="work">Back to work phase</button><button data-r="night">Skip to the night</button><button data-r="cp">Save checkpoint here</button><button data-r="ending">Jump to midnight (ending)</button><h3>Run</h3><button data-r="jumpscare">Trigger jumpscare</button><button data-r="retry">Retry from hour</button><button data-r="restart">Reload game</button><button data-r="defaults">Reset flags</button>';
    h += '<p style="color:#6b7790;margin-top:14px;font-size:12px">Hotkeys work in-game without opening this menu (keys 1-8, F3 debug text). Flags are saved between sessions.</p>';
    panel.innerHTML = h;
    syncUI();
  }
  function syncUI() {
    panel.querySelectorAll('[data-flag]').forEach(el => el.checked = !!F[el.dataset.flag]);
    panel.querySelectorAll('[data-slider]').forEach(el => { el.value = F[el.dataset.slider]; panel.querySelector('[data-val="' + el.dataset.slider + '"]').textContent = (+F[el.dataset.slider]).toFixed(2).replace(/\.?0+$/, ''); });
    panel.querySelectorAll('[data-ts]').forEach(el => el.style.borderColor = +el.dataset.ts === F.timeScale ? '#7bd88f' : '');
  }
  function toggle(k) { F[k] = !F[k]; save(); syncUI(); H.applyFlags && H.applyFlags(); H.devToast((F[k] ? 'ON  ' : 'OFF ') + k); }
  function setMenu(open) {
    H.menuOpen = open; panel.hidden = !open;
    const start = document.getElementById('start');
    if (open) { document.exitPointerLock && document.exitPointerLock(); start.hidden = true; }
    else if (!q.has('nolock') && H.G && !H.G.over && !H.G.caught && !(H.work && H.work.seated)) start.hidden = false; // click to resume
  }
  H.devToggleMenu = () => setMenu(!H.menuOpen);
  document.body.appendChild(panel); build();

  panel.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.flag) { F[t.dataset.flag] = t.checked; save(); H.applyFlags && H.applyFlags(); }
  });
  panel.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.slider) { F[t.dataset.slider] = parseFloat(t.value); save(); syncUI(); }
  });
  panel.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    const A = H.api; if (!A) return;
    const { P, D, G } = A;
    if (t.id === 'dv-close') return setMenu(false);
    if (t.dataset.diff) { H.setDifficulty(t.dataset.diff); return; }
    if (t.dataset.ts) { F.timeScale = +t.dataset.ts; save(); syncUI(); }
    if (t.dataset.time) { G.minutes = +t.dataset.time; H.devToast('Clock ' + A.fmt(G.minutes)); }
    if (t.dataset.add) { G.minutes += +t.dataset.add; H.devToast('Clock ' + A.fmt(G.minutes)); }
    if (t.dataset.tp) { const r = ROOMS[t.dataset.tp]; if (P.hidden) H.exitHide(true); P.x = r[0]; P.z = r[1]; if (r[2] !== undefined) P.yaw = r[2]; H.devToast('Teleported: ' + t.dataset.tp); }
    if (t.dataset.r === 'ending') { G.minutes = 24 * 60 - 0.2; if (H.work.phase !== 'night') H.work.startNight(), G.minutes = 24 * 60 - 0.2; setMenu(false); }
    if (t.dataset.r === 'map-house') H.loadMap('house');
    if (t.dataset.r === 'map-arena') H.loadMap('arena');
    if (t.dataset.r === 'cp') { H.takeCheckpoint(false); }
    if (t.dataset.r === 'night') { H.work.startNight(); setMenu(false); }
    if (t.dataset.r === 'work') { F.resign = false; save(); syncUI(); H.work.setPhase('work'); H.devToast('Work phase (demon dormant, clock frozen)'); }
    if (t.dataset.r === 'items') { H.T.duck += 5; H.T.salt += 5; H.T.coffee += 3; H.devToast('+5 ducks, +5 salt, +3 coffee'); }
    if (t.dataset.r === 'doors') { H.T.doors.forEach(d => { d.open = true; }); H.devToast('All doors open'); }
    if (t.dataset.r === 'shut') { H.T.doors.forEach(d => { d.open = false; }); H.devToast('All doors shut'); }
    if (t.dataset.d) {
      const k = t.dataset.d;
      if (k === 'far') { const w = A.spawnFar(); D.x = w[0]; D.z = w[1]; D.path = []; D.state = 'patrol'; D.pause = 1; }
      if (k === 'near') {
        let best = H.WAYPOINTS[0], bd = 1e9;
        H.WAYPOINTS.forEach(w => { const d = Math.abs(Math.hypot(w[0] - P.x, w[1] - P.z) - 6); if (d < bd) { bd = d; best = w; } });
        D.x = best[0]; D.z = best[1]; D.path = []; D.state = 'patrol'; D.pause = 0;
      }
      if (k === 'patrol') { D.state = 'patrol'; D.path = []; D.pause = 0; D.awareness = 0; }
      if (k === 'chase') { D.state = 'chase'; D.lostT = 0; D.repath = 0; D.awareness = 1; }
      if (k === 'search') { D.state = 'search'; D.searchQ = [{ x: P.x, z: P.z }]; D.path = []; D.pause = 0; }
      if (k === 'check') { let sp = P.hideSpot, bd = 1e9; if (!sp) H.HIDES.forEach(h => { const q = Math.hypot(h.enter.x - P.x, h.enter.z - P.z); if (q < bd) { bd = q; sp = h; } }); D.knownSpot = null; H.demonStartCheck(D, sp); H.devToast('Demon checks: ' + sp.id); }
      if (k === 'reset') { const w = A.spawnFar(); A.resetDemon(w[0], w[1]); }
      H.devToast('Demon: ' + k);
    }
    if (t.dataset.r === 'jumpscare') { setMenu(false); A.onCaught(); }
    if (t.dataset.r === 'retry') { if (G.caught) A.retry(); else { G.minutes = Math.floor(G.minutes / 60) * 60; Object.assign(P, { x: H.START.x, z: H.START.z, yaw: H.START.yaw }); const w = A.spawnFar(); A.resetDemon(w[0], w[1]); H.devToast('Reset to ' + A.fmt(G.minutes)); } }
    if (t.dataset.r === 'restart') location.reload();
    if (t.dataset.r === 'defaults') { Object.assign(F, DEFAULTS); save(); syncUI(); H.applyFlags && H.applyFlags(); }
  });

  // ---- hotkeys ----
  const HOT = { Digit1: 'god', Digit2: 'noclip', Digit3: 'freezeTime', Digit4: 'freezeDemon', Digit5: 'blind', Digit6: 'deaf', Digit7: 'fullbright', Digit8: 'minimap' };
  addEventListener('keydown', e => {
    if (e.code === 'Backquote' || e.code === 'F2') { e.preventDefault(); setMenu(!H.menuOpen); return; }
    if (e.repeat || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'range')) return;
    if (HOT[e.code]) toggle(HOT[e.code]);
  });
  H.loadMap = name => { const u = new URL(location.href); u.searchParams.set('map', name); if (name === 'arena') u.searchParams.set('phase', 'night'); location.href = u.toString(); };
  document.querySelectorAll('[data-map]').forEach(b => {
    b.classList.toggle('sel', b.dataset.map === H.MAPNAME);
    b.addEventListener('click', e => { e.stopPropagation(); if (b.dataset.map !== H.MAPNAME) H.loadMap(b.dataset.map); });
  });
  document.querySelectorAll('[data-pick]').forEach(b => {
    b.classList.toggle('sel', b.dataset.pick === F.diff);
    b.addEventListener('click', e => { e.stopPropagation(); H.setDifficulty(b.dataset.pick); });
  });
  if (q.has('menu')) setTimeout(() => setMenu(true), 0);
})(window.H = window.H || {});
