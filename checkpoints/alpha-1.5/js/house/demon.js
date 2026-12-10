/* Demon AI (pure logic, no THREE): A* on the tile grid, sight (cone + LOS), hearing (path distance vs noise),
   state machine: patrol -> investigate -> chase -> search -> patrol. Testable headlessly. */
(function (H) {
  const key = (x, y) => y * H.W + x;
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const turnToward = (cur, target, maxStep) => { const d = angDiff(target, cur); return cur + Math.max(-maxStep, Math.min(maxStep, d)); };
  H.angDiff = angDiff;

  // ---- sight ----
  // walls/tall furniture always block; low furniture (< 1.2 m) only hides a crouching player
  H.blocksSight = (tx, ty, crouch) => { const h = H.SOLID[H.tile(tx, ty)]; return (!!h && (h >= 1.2 || crouch)) || (!!H.doorShut && H.doorShut(tx, ty)); };
  H.hasLOS = (ax, az, bx, bz, crouch) => {
    const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.hypot(dx, dz) / 0.12);
    for (let i = 1; i < n; i++) if (H.blocksSight(Math.floor(ax + dx * i / n), Math.floor(az + dz * i / n), crouch)) return false;
    return true;
  };

  // ---- path distance field (for sound) ----
  H.distField = (tx, ty) => {
    const f = new Int16Array(H.W * H.H).fill(-1);
    if (H.isSolid(tx, ty)) return f;
    const q = [[tx, ty]]; f[key(tx, ty)] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= H.W || ny >= H.H || H.isSolid(nx, ny) || f[key(nx, ny)] >= 0) continue;
        f[key(nx, ny)] = f[key(x, y)] + 1; q.push([nx, ny]);
      }
    }
    return f;
  };

  // ---- A* (8-neighbour, no corner cutting). Returns world-space tile centres, excluding the start tile. ----
  function nearestFree(tx, ty) {
    for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (!H.isSolid(tx + dx, ty + dy) && tx + dx >= 0 && ty + dy >= 0 && tx + dx < H.W && ty + dy < H.H) return [tx + dx, ty + dy];
    return null;
  }
  H.findPath = (sx, sz, tx, tz) => {
    const s = nearestFree(Math.floor(sx), Math.floor(sz)), t = nearestFree(Math.floor(tx), Math.floor(tz));
    if (!s || !t) return [];
    const N = H.W * H.H, g = new Float32Array(N).fill(1e9), f = new Float32Array(N).fill(1e9);
    const par = new Int16Array(N).fill(-1), closed = new Uint8Array(N);
    const hf = (x, y) => { const dx = Math.abs(x - t[0]), dy = Math.abs(y - t[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const open = [key(s[0], s[1])]; g[open[0]] = 0; f[open[0]] = hf(s[0], s[1]);
    const goal = key(t[0], t[1]);
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === goal) break;
      closed[cur] = 1;
      const cx = cur % H.W, cy = (cur / H.W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= H.W || ny >= H.H || H.isSolid(nx, ny) || (H.saltAt && H.saltAt(nx, ny))) continue;
        if (dx && dy && (H.isSolid(cx + dx, cy) || H.isSolid(cx, cy + dy))) continue; // no corner cutting
        const nk = key(nx, ny); if (closed[nk]) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[nk]) { g[nk] = ng; par[nk] = cur; f[nk] = ng + hf(nx, ny); if (!open.includes(nk)) open.push(nk); }
      }
    }
    if (par[goal] < 0 && goal !== key(s[0], s[1])) return [];
    const out = []; let c = goal;
    while (c !== key(s[0], s[1]) && c >= 0) { out.push({ x: (c % H.W) + 0.5, z: ((c / H.W) | 0) + 0.5 }); c = par[c]; }
    return out.reverse();
  };

  // a decoy noise (duck): wanders over to investigate if it is not already hunting/checking
  H.demonHear = function (d, x, z, level) {
    if (d.state === 'chase' || d.state === 'check' || (d.F && d.F.deaf)) return false;
    const f = H.distField(Math.floor(x), Math.floor(z)), hd = f[Math.floor(d.z) * H.W + Math.floor(d.x)];
    if (hd < 0 || hd > level * 13 * ((d.F && d.F.hearMul) || 1)) return false;
    startInvestigate(d, x, z); d.decoy = { x, z }; return true;
  };

  // patrol waypoints (world coords, all on free tiles)
  H.WAYPOINTS = H.MAPNAME === 'arena' ? [
    [4.5, 3.5], [18.5, 3.5], [31.5, 3.5], [4.5, 12.5], [12.5, 12.5], [23.5, 10.5], [31.5, 12.5],
    [4.5, 22.5], [18.5, 22.5], [31.5, 22.5], [12.5, 17.5], [25.5, 18.5], [18.5, 10.5]
  ] : [
    [4.5, 4.5], [12.5, 4.5], [19.5, 3.5], [6.5, 7.5], [11.5, 8.5], [17.5, 7.5],
    [3.5, 12.5], [11.5, 10.5], [14.5, 11.5], [21.5, 12.5], [19.5, 10.5]
  ];

  H.makeDemon = function (x, z) {
    return {
      x: x, z: z, yaw: 0, state: 'patrol', path: [], pi: 0, pause: 3, wp: -1,
      awareness: 0, lostT: 0, lastKnown: null, heardPos: null, target: null, searchQ: [],
      checkList: [], knownSpot: null, checkSpot: null, checkPhase: 'go', checkT: 0, opened: false, prevHidden: false, justOpened: false,
      repath: 0, moving: false, sees: false, heard: false, dist: 99, t: 0, stride: 0, chaseStarted: false
    };
  };
  H.farthestWaypoint = (px, pz) => {
    let best = H.WAYPOINTS[0], bd = -1;
    for (const w of H.WAYPOINTS) { const d = Math.hypot(w[0] - px, w[1] - pz); if (d > bd) { bd = d; best = w; } }
    return best;
  };

  function setPath(d, tx, tz) { d.path = H.findPath(d.x, d.z, tx, tz); d.pi = 0; }
  function follow(d, dt, speed, turn) {
    d.moving = false;
    if (d.doorHold > 0) { d.doorHold -= dt; return false; } // opening a door / smashing a duck
    while (d.pi < d.path.length) {
      const p = d.path[d.pi], dx = p.x - d.x, dz = p.z - d.z, dd = Math.hypot(dx, dz);
      if (dd < 0.12) { d.pi++; continue; }
      const st = Math.min(dd, speed * dt);
      d.x += dx / dd * st; d.z += dz / dd * st; d.moving = true;
      d.yaw = turnToward(d.yaw, Math.atan2(-dx, -dz), turn * dt);
      d.stride += st;
      return false;
    }
    return true;
  }
  const arrived = d => d.pi >= d.path.length;

  function startChase(d, G) {
    d.state = 'chase'; d.lostT = 0; d.repath = 0; d.searchQ = []; d.chaseStarted = true; d.justAlerted = true;
  }
  function startInvestigate(d, tx, tz) {
    d.state = 'investigate'; d.target = { x: tx, z: tz }; setPath(d, tx, tz); d.pause = 0;
  }
  function startSearch(d, around, count) {
    d.state = 'search'; d.searchQ = []; d.lastKnown = around; d.pause = 0;
    d.searchQ.push({ x: around.x, z: around.z });
    for (let i = 0; i < count; i++) {
      for (let tries = 0; tries < 12; tries++) {
        const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5;
        const x = around.x + Math.cos(a) * r, z = around.z + Math.sin(a) * r;
        if (!H.isSolid(Math.floor(x), Math.floor(z)) && x > 1 && z > 1 && x < H.W - 1 && z < H.H - 1) { d.searchQ.push({ x, z }); break; }
      }
    }
    d.checkList = buildCheckList(d, around);
    const t = d.searchQ.shift(); setPath(d, t.x, t.z);
  }

  // ---- hiding-spot checks ----
  function startCheck(d, sp) { d.state = 'check'; d.checkSpot = sp; d.checkPhase = 'go'; d.checkT = 0; d.opened = false; setPath(d, sp.enter.x, sp.enter.z); }
  H.demonStartCheck = startCheck;
  function buildCheckList(d, around) {
    const base = d.F && d.F.checkChance !== undefined ? d.F.checkChance : 0.65;
    const out = [];
    H.HIDES.forEach(sp => {
      const dd = Math.hypot(sp.enter.x - around.x, sp.enter.z - around.z);
      if (dd > 10 && sp !== d.knownSpot) return;
      const p = (dd < 3 ? 0.4 + base * 0.6 : base) * (1 - dd / 22);
      if (sp === d.knownSpot || Math.random() < p) out.push({ sp, dd: sp === d.knownSpot ? -1 : dd });
    });
    out.sort((a, b) => a.dd - b.dd);
    return out.map(o => o.sp);
  }
  function nearestSpot(d) {
    let best = null, bd = 9;
    H.HIDES.forEach(sp => { const q = Math.hypot(sp.enter.x - d.x, sp.enter.z - d.z); if (q < bd) { bd = q; best = sp; } });
    return best;
  }

  /* Returns 'caught' when the demon grabs the player, otherwise null.
     G: { flashOn, menace (0..1) }  P: player (x,z,noise,crouch,sprint) */
  H.updateDemon = function (d, dt, P, G) {
    d.t += dt; d.justAlerted = false; d.justOpened = false;
    const F = G.flags || {}; d.F = F;
    const menace = G.menace || 0, sc = (1 + 0.3 * menace) * (F.demonSpeed || 1);
    const dx = P.x - d.x, dz = P.z - d.z, dist = Math.hypot(dx, dz); d.dist = dist;

    // ---- senses ----
    const toP = Math.atan2(-dx, -dz);
    const range = (G.flashOn ? 12 : 7) * (P.crouch ? 0.65 : 1) * (P.sprint ? 1.2 : 1) * (H.lightMul ? H.lightMul(P) : 1) * (F.sightMul || 1);
    const inCone = Math.abs(angDiff(toP, d.yaw)) < 1.0; // ~115 deg field of view
    const los = dist < range + 1 && H.hasLOS(d.x, d.z, P.x, P.z, P.crouch);
    d.sees = !F.blind && los && ((inCone && dist < range) || dist < 1.6);
    // hiding: if it was looking at you (or chasing in sight) when you hid, it knows the spot
    if (P.hidden && !d.prevHidden && (d.sees || (d.state === 'chase' && los))) d.knownSpot = P.hideSpot;
    if (!P.hidden) d.knownSpot = null;
    d.prevHidden = !!P.hidden;
    if (P.hidden) d.sees = false;
    if (d.sees) d.awareness += dt * (0.9 + Math.max(0, (range - dist) / range) * 3.2);
    else d.awareness = Math.max(0, d.awareness - dt * 0.35);
    d.awareness = Math.min(d.awareness, 1.5);
    // peeking from a hiding spot while it is looking your way gives you away (it notices the movement)
    if (P.hidden && P.peek && (P.peekAmt || 0) > 0.5 && !F.peekSafe && los && inCone && dist < range * 0.7) d.awareness = Math.min(1.5, d.awareness + dt * 1.4);

    d.heard = false;
    if (P.noise > 0 && !F.deaf) {
      const f = H.distField(Math.floor(P.x), Math.floor(P.z));
      const hd = f[Math.floor(d.z) * H.W + Math.floor(d.x)];
      if (hd >= 0 && hd <= P.noise * 13 * (F.hearMul || 1)) {
        d.heard = true; d.heardPos = { x: P.x, z: P.z };
        if (hd <= 4 && d.state !== 'chase') d.awareness += dt * 0.8; // very close noises put it on edge
      }
    }

    // ---- transitions ----
    if (d.state !== 'chase') {
      if (d.awareness >= 1 || (d.sees && dist < 2.2)) { if (P.hidden) { d.knownSpot = P.hideSpot; d.awareness = 0.6; } else startChase(d, G); }
      else if (d.heard) {
        const hp = d.heardPos;
        if (d.state !== 'investigate' || Math.hypot(hp.x - d.target.x, hp.z - d.target.z) > 3) startInvestigate(d, hp.x, hp.z);
      }
    }

    // out of breath: the gasp gives your spot away to anything that hears it, and right next to it you are found on the spot
    if (P.hidden && P.breath <= 0 && !F.hideSafe) {
      d.knownSpot = P.hideSpot; // the gasp carries through the house: it comes straight for the spot
      if (dist < 2.5 && d.state !== 'check') return 'found';
    }
    if (P.hidden && d.knownSpot && d.state !== 'check') startCheck(d, d.knownSpot);

    // ---- behaviour ----
    switch (d.state) {
      case 'patrol': {
        if (d.pause > 0) { d.pause -= dt; d.yaw += Math.sin(d.t * 1.7) * dt * 0.9; d.moving = false; break; }
        if (!d.path.length || arrived(d)) {
          let wi;
          if (Math.random() < 0.2 + 0.35 * menace) { // pressure: sometimes sweep toward the player's area
            let bd = 1e9; wi = 0; H.WAYPOINTS.forEach((w, i) => { const q = Math.hypot(w[0] - P.x, w[1] - P.z); if (q < bd && i !== d.wp) { bd = q; wi = i; } });
          } else { do { wi = Math.floor(Math.random() * H.WAYPOINTS.length); } while (wi === d.wp); }
          d.wp = wi; setPath(d, H.WAYPOINTS[wi][0], H.WAYPOINTS[wi][1]);
        }
        if (follow(d, dt, 1.3 * sc, 4)) {
          d.pause = 1.5 + Math.random() * 2.5; d.path = [];
          const cc = F.checkChance !== undefined ? F.checkChance : 0.65;
          if (Math.random() < (0.12 + 0.3 * menace) * (cc / 0.65)) { const sp = nearestSpot(d); if (sp) startCheck(d, sp); }
        }
        break;
      }
      case 'investigate': {
        if (d.pause > 0) {
          d.pause -= dt; d.yaw += Math.sin(d.t * 2.1) * dt * 1.4; d.moving = false;
          if (d.pause <= 0) startSearch(d, d.target, 2);
          break;
        }
        if (follow(d, dt, 1.8 * sc, 5)) d.pause = 2.5;
        break;
      }
      case 'search': {
        if (d.pause > 0) { d.pause -= dt; d.yaw += Math.sin(d.t * 2.4) * dt * 1.6; d.moving = false; break; }
        if (follow(d, dt, 1.6 * sc, 5)) {
          d.pause = 1.2 + Math.random();
          if (d.checkList && d.checkList.length) { startCheck(d, d.checkList.shift()); break; }
          if (d.searchQ.length) { const t = d.searchQ.shift(); setPath(d, t.x, t.z); }
          else { d.state = 'patrol'; d.path = []; d.pause = 1; d.awareness = 0; }
        }
        break;
      }
      case 'check': {
        const sp = d.checkSpot;
        if (!sp) { d.state = 'search'; break; }
        if (d.checkPhase === 'go') { if (follow(d, dt, 1.7 * sc, 5)) { d.checkPhase = 'look'; d.checkT = 0; d.opened = false; } break; }
        d.moving = false; d.checkT += dt;
        d.yaw = turnToward(d.yaw, Math.atan2(-(sp.center.x - d.x), -(sp.center.z - d.z)), 6 * dt);
        if (!d.opened && d.checkT > 0.5) { d.opened = true; d.justOpened = true; }
        const inside = P.hidden && P.hideSpot === sp;
        if (inside && d.opened && P.breath <= 0) return 'found'; // gasped
        if (inside && d.opened && P.peek && !F.peekSafe) return 'found'; // moved while it was looking in
        if (d.checkT >= 2.6) {
          if (inside && !F.hideSafe) {
            const risk = Math.min(1, sp.risk * (F.spotRisk === undefined ? 1 : F.spotRisk));
            if (d.knownSpot === sp || Math.random() < risk) return 'found';
          }
          d.state = 'search'; d.pause = 1.2; d.path = []; d.checkSpot = null; d.opened = false;
        }
        break;
      }
      case 'chase': {
        if (d.sees) { d.lostT = 0; d.lastKnown = { x: P.x, z: P.z }; }
        else { d.lostT += dt; if (d.heard) { d.lastKnown = d.heardPos; d.lostT = Math.min(d.lostT, 1.5); } }
        d.repath -= dt;
        if (d.repath <= 0) { const tg = d.sees ? P : (d.lastKnown || P); setPath(d, tg.x, tg.z); d.repath = 0.3; }
        follow(d, dt, 3.2 * sc, 9);
        if (d.lostT > 3) { startSearch(d, d.lastKnown || { x: d.x, z: d.z }, 4); d.awareness = 0.3; break; }
        if (!P.hidden && dist < 1.0 && (d.sees || dist < 0.8)) return 'caught';
        break;
      }
    }
    return null;
  };
})(window.H = window.H || {});
