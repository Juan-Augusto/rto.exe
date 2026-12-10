/* Phase 4: tools + noise objects.
   - creaky doors: closed doors block movement and sight. Opening is loud (crouch+E = slow and quiet). The demon opens them too (you hear it).
   - light switches: lit rooms make you easier to see, dark rooms hide you. Clicking a switch is a small noise.
   - rubber duck (R): thrown ahead, squeaks 3x, the demon investigates the squeak.
   - salt (T): a line on the floor the demon cannot path across for 30 s.
   - coffee (V): 12 s of speed, but footsteps are louder, then a 6 s crash.
   Pure logic lives here (testable in node); meshes are only built when a scene is given. */
(function (H) {
  const T = H.T = { duck: 1, salt: 1, coffee: 0, coffeeT: 0, crashT: 0, doors: [], salts: [], ducks: [], pickups: [], lights: [], scene: null };
  const ARENA = H.MAPNAME === 'arena';
  const DOOR_TILES = ARENA ? [] : [[3, 6], [11, 6], [19, 6], [3, 9], [11, 9], [20, 9]];
  const SALT_LIFE = 30, DUCK_SQUEAKS = 3;
  const doorAt = (tx, ty) => T.doors.find(d => d.x === tx && d.y === ty);

  H.doorShut = (tx, ty) => { const d = doorAt(tx, ty); return !!d && !d.open; };
  H.saltAt = (tx, ty) => T.salts.some(s => s.x === tx && s.y === ty);

  // switches: stand = where you use it, m = marker position on the wall
  const SWITCHES = ARENA ? [] : [
    { room: 'o', stand: [4.5, 5.5], m: [4.5, 5.93] }, { room: 'b', stand: [12.5, 5.5], m: [12.5, 5.93] },
    { room: 'k', stand: [20.5, 5.5], m: [20.5, 5.93] }, { room: 'h', stand: [1.5, 8.5], m: [1.5, 8.93] },
    { room: 't', stand: [4.5, 10.5], m: [4.5, 10.07] }, { room: 'l', stand: [12.5, 10.5], m: [12.5, 10.07] },
    { room: 'c', stand: [21.5, 10.5], m: [21.5, 10.07] }
  ];
  const PICKUPS = ARENA ? [
    ['duck', 6.5, 8.5], ['duck', 30.5, 8.5], ['duck', 10.5, 20.5], ['duck', 28.5, 22.5],
    ['salt', 3.5, 20.5], ['salt', 32.5, 3.5], ['salt', 20.5, 15.5], ['salt', 14.5, 5.5],
    ['coffee', 18.5, 8.5], ['coffee', 8.5, 11.5], ['coffee', 27.5, 17.5]
  ] : [
    ['duck', 5.5, 1.5], ['duck', 13.5, 4.5], ['duck', 16.5, 13.5], ['duck', 5.5, 13.5],
    ['salt', 22.5, 1.5], ['salt', 21.5, 8.5], ['salt', 3.5, 8.5], ['salt', 14.5, 1.5],
    ['coffee', 21.5, 3.5], ['coffee', 13.5, 1.5], ['coffee', 15.5, 8.5]
  ];
  const PCOL = { duck: 0xffd22e, salt: 0xf2f2f2, coffee: 0x7a4a24 };
  const PNAME = { duck: 'rubber duck', salt: 'salt', coffee: 'coffee' };

  H.initTools = function (scene) {
    T.scene = scene || null;
    T.doors = DOOR_TILES.map(([x, y]) => ({ x, y, open: false, a: 0, dT: 0, dOpening: false, mesh: null }));
    T.pickups = PICKUPS.map(([kind, x, z]) => ({ kind, x, z, got: false, mesh: null }));
    const lamps = H.lamps || {};
    const map = { o: 'office', h: 'hall', l: 'living', b: 'bedroom', k: 'kitchen', t: 'bath', c: 'storage' };
    T.lights = SWITCHES.map(s => { const lamp = lamps[map[s.room]] || null; return Object.assign({ on: true, lamp, base: lamp ? lamp.intensity : 0 }, s); });
    if (!scene || typeof THREE === 'undefined') return;
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x6a4e34 });
    T.doors.forEach(d => {
      const piv = new THREE.Group(); piv.position.set(d.x, 0, d.y + 0.5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, 0.09), doorMat); m.position.set(0.5, 1.1, 0); piv.add(m);
      scene.add(piv); d.mesh = piv;
    });
    const swMat = new THREE.MeshBasicMaterial({ color: 0xd8c48a });
    T.lights.forEach(l => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.05), swMat); m.position.set(l.m[0], 1.3, l.m[1]); scene.add(m); });
    T.pickups.forEach(p => {
      const g = p.kind === 'coffee' ? new THREE.CylinderGeometry(0.09, 0.07, 0.16, 8) : new THREE.BoxGeometry(0.2, 0.16, 0.2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PCOL[p.kind] })); m.position.set(p.x, 0.3, p.z); scene.add(m); p.mesh = m;
    });
  };

  const fwd = P => [-Math.sin(P.yaw), -Math.cos(P.yaw)];
  const facing = (P, x, z, lim) => Math.abs(H.angDiff(Math.atan2(-(x - P.x), -(z - P.z)), P.yaw)) < lim;

  H.nearDoor = function (P) {
    let best = null, bd = 1e9;
    for (const d of T.doors) {
      const cx = d.x + 0.5, cz = d.y + 0.5, dd = Math.hypot(cx - P.x, cz - P.z);
      if (dd > 1.7 || !facing(P, cx, cz, 1.1)) continue;
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  };
  const nearSwitch = P => T.lights.find(l => Math.hypot(l.stand[0] - P.x, l.stand[1] - P.z) < 1.5 && facing(P, l.m[0], l.m[1], 1.3));
  const nearPickup = P => T.pickups.find(p => !p.got && Math.hypot(p.x - P.x, p.z - P.z) < 1.3);

  // what E would do right now (besides hiding): { type, label }
  H.interactTarget = function (P, D) {
    const pk = nearPickup(P); if (pk) return { type: 'pickup', obj: pk, label: 'Pick up ' + PNAME[pk.kind] };
    const dr = H.nearDoor(P), sw = nearSwitch(P);
    const drClose = dr && facing(P, dr.x + 0.5, dr.y + 0.5, 0.6);
    if (sw && !drClose) return { type: 'switch', obj: sw, label: sw.on ? 'Turn light off' : 'Turn light on' };
    if (dr) {
      if (dr.open && (Math.floor(P.x) === dr.x && Math.floor(P.z) === dr.y || (D && Math.hypot(D.x - dr.x - 0.5, D.z - dr.y - 0.5) < 1.3))) return null;
      return { type: 'door', obj: dr, label: (dr.open ? 'Close door' : 'Open door') + (P.crouch ? ' (quietly)' : '  (crouch: quietly)') };
    }
    return null;
  };

  H.toolInteract = function (P) {
    const t = H.interactTarget(P, H.api && H.api.D); if (!t) return false;
    if (t.type === 'pickup') { t.obj.got = true; T[t.obj.kind]++; if (t.obj.mesh) t.obj.mesh.visible = false; if (H.sfx) H.sfx.pick(); }
    else if (t.type === 'switch') { t.obj.on = !t.obj.on; if (t.obj.lamp) t.obj.lamp.intensity = t.obj.on ? t.obj.base : 0; P.burstV = 0.2; P.burstT = 0.3; if (H.sfx) H.sfx.click(); }
    else {
      const d = t.obj; d.open = !d.open;
      P.burstV = P.crouch ? 0.1 : 0.5; P.burstT = P.crouch ? 0.8 : 0.7;
      if (H.sfx) H.sfx.creak(P.crouch ? 0.25 : 1);
    }
    return true;
  };

  // ---- thrown / placed / drunk ----
  H.throwDuck = function (P) {
    if (T.duck <= 0 || P.hidden) return false;
    const [fx, fz] = fwd(P); let x = P.x, z = P.z;
    for (let i = 0; i < 45; i++) {
      const nx = x + fx * 0.2, nz = z + fz * 0.2, tx = Math.floor(nx), tz = Math.floor(nz);
      if (H.isSolid(tx, tz) || H.doorShut(tx, tz)) break;
      x = nx; z = nz;
    }
    if (!(H.FLAGS && H.FLAGS.infItems)) T.duck--;
    const duck = { x, z, left: DUCK_SQUEAKS, t: 0.35, life: 25, mesh: null };
    if (T.scene && typeof THREE !== 'undefined') {
      duck.mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd22e })); duck.mesh.position.set(x, 0.1, z); T.scene.add(duck.mesh);
    }
    T.ducks.push(duck); if (H.sfx) H.sfx.throwSound();
    return true;
  };

  H.placeSalt = function (P) {
    if (T.salt <= 0 || P.hidden) return false;
    const tx = Math.floor(P.x), ty = Math.floor(P.z);
    if (H.isSolid(tx, ty) || H.saltAt(tx, ty) || !H.floorChar(tx, ty)) return false;
    if (!(H.FLAGS && H.FLAGS.infItems)) T.salt--;
    const s = { x: tx, y: ty, t: SALT_LIFE, mesh: null };
    if (T.scene && typeof THREE !== 'undefined') {
      const g = new THREE.PlaneGeometry(0.95, 0.95); g.rotateX(-Math.PI / 2);
      s.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8e8e8, transparent: true, opacity: 0.8 })); s.mesh.position.set(tx + 0.5, 0.02, ty + 0.5); T.scene.add(s.mesh);
    }
    T.salts.push(s); P.burstV = 0.1; P.burstT = 0.3; if (H.sfx) H.sfx.click();
    return true;
  };

  H.drinkCoffee = function (P) {
    if (T.coffee <= 0 || T.coffeeT > 0) return false;
    if (!(H.FLAGS && H.FLAGS.infItems)) T.coffee--;
    T.coffeeT = 12; T.crashT = 6; if (H.sfx) H.sfx.click();
    return true;
  };

  // sight modifier from room lighting: lit rooms show you off, dark rooms hide you
  H.lightMul = function (P) {
    const ch = H.floorChar(Math.floor(P.x), Math.floor(P.z));
    const l = T.lights.find(q => q.room === ch);
    return !l || l.on ? 1.15 : 0.75;
  };

  // checkpoint support: what you carry and what you changed in the house
  H.snapshotTools = () => ({
    inv: { duck: T.duck, salt: T.salt, coffee: T.coffee },
    doors: T.doors.map(d => d.open), lights: T.lights.map(l => l.on), got: T.pickups.map(p => p.got)
  });
  H.restoreTools = function (s) {
    if (!s) return;
    T.duck = s.inv.duck; T.salt = s.inv.salt; T.coffee = s.inv.coffee;
    T.doors.forEach((d, i) => { d.open = s.doors[i]; d.a = d.open ? 1 : 0; d.rate = 0; d.dOpening = false; if (d.mesh) d.mesh.rotation.y = -d.a * 1.5; });
    T.lights.forEach((l, i) => { l.on = s.lights[i]; if (l.lamp) l.lamp.intensity = l.on ? l.base : 0; });
    T.pickups.forEach((p, i) => { p.got = s.got[i]; if (p.mesh) p.mesh.visible = !p.got; });
  };

  H.resetTools = function () {
    T.ducks.forEach(d => d.mesh && T.scene.remove(d.mesh)); T.ducks.length = 0;
    T.salts.forEach(s => s.mesh && T.scene.remove(s.mesh)); T.salts.length = 0;
    T.coffeeT = 0; T.crashT = 0;
  };

  H.updateTools = function (dt, P, D, G) {
    // coffee
    if (T.coffeeT > 0) { T.coffeeT -= dt; if (T.coffeeT < 0) T.coffeeT = 0; }
    else if (T.crashT > 0) T.crashT = Math.max(0, T.crashT - dt);
    P.coffeeMul = T.coffeeT > 0 ? 1.35 : T.crashT > 0 ? 0.85 : 1;
    P.noiseMul = T.coffeeT > 0 ? 1.6 : 1;
    // doors: animate, and the demon opens closed doors in its way
    for (const d of T.doors) {
      if (!d.open && D && !d.dOpening && Math.hypot(D.x - d.x - 0.5, D.z - d.y - 0.5) < 1.1 && D.moving) { d.dOpening = true; d.dT = 0.9; D.doorHold = 0.9; }
      if (d.dOpening) { d.dT -= dt; if (d.dT <= 0) { d.dOpening = false; d.open = true; D.justDoor = { x: d.x + 0.5, z: d.y + 0.5 }; if (H.sfx) H.sfx.creakAt(d.x + 0.5, d.y + 0.5); } }
      d.a += ((d.open ? 1 : 0) - d.a) * Math.min(1, dt * (d.rate || 5));
      if (d.rate && d.open && d.a > 0.97) d.rate = 0;
      if (d.rate && !d.open && d.a < 0.03) d.rate = 0;
      if (d.mesh) d.mesh.rotation.y = -d.a * 1.5;
    }
    // salt wears off
    for (let i = T.salts.length - 1; i >= 0; i--) {
      const s = T.salts[i]; s.t -= dt;
      if (s.mesh) s.mesh.material.opacity = s.t < 5 ? 0.3 + 0.5 * Math.abs(Math.sin(s.t * 6)) : 0.8;
      if (s.t <= 0) { if (s.mesh) T.scene.remove(s.mesh); T.salts.splice(i, 1); }
    }
    // ducks squeak, the demon investigates, it smashes the duck when it arrives
    for (let i = T.ducks.length - 1; i >= 0; i--) {
      const k = T.ducks[i]; k.life -= dt;
      if (k.left > 0) {
        k.t -= dt;
        if (k.t <= 0) { k.left--; k.t = 1.8; if (H.sfx) H.sfx.squeakAt(k.x, k.z); if (D && H.demonHear) H.demonHear(D, k.x, k.z, 0.9); }
      }
      const smashed = D && Math.hypot(D.x - k.x, D.z - k.z) < 1.2;
      if (smashed) { D.doorHold = Math.max(D.doorHold || 0, 1.2); if (H.sfx) H.sfx.smash(); }
      if (smashed || k.life <= 0) { if (k.mesh) T.scene.remove(k.mesh); T.ducks.splice(i, 1); }
    }
    T.pickups.forEach(p => { if (p.mesh && !p.got) { p.mesh.position.y = 0.3 + Math.sin(G.t * 2 + p.x) * 0.04; p.mesh.rotation.y += dt; } });
  };
})(window.H = window.H || {});
