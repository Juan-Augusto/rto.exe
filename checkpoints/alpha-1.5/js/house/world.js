/* Builds the 3D house from the tile map. Everything is instanced; "sketch" pencil textures are drawn on canvases. */
(function (H) {
  function sketchTex(base, ink, strokes, seed, outline) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = ink; g.lineCap = 'round';
    for (let i = 0; i < strokes; i++) { // diagonal pencil hatching
      g.globalAlpha = 0.08 + r() * 0.22; g.lineWidth = 0.6 + r() * 0.9;
      const x = r() * 128, y = r() * 128, l = 8 + r() * 30, a = -0.95 + r() * 0.35;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    if (outline) { // wobbly hand-drawn tile outline
      g.globalAlpha = 0.7; g.lineWidth = 1.6;
      const j = () => (r() - 0.5) * 3;
      g.beginPath(); g.moveTo(1 + j(), 1 + j()); g.lineTo(64, 1 + j()); g.lineTo(127 + j(), 1 + j());
      g.lineTo(127 + j(), 64); g.lineTo(127 + j(), 127 + j()); g.lineTo(64, 127 + j()); g.lineTo(1 + j(), 127 + j());
      g.lineTo(1 + j(), 64); g.closePath(); g.stroke();
    }
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const mat = (base, seed, strokes = 160, outline = true) =>
    new THREE.MeshLambertMaterial({ map: sketchTex(base, '#15130f', strokes, seed, outline) });

  const FLOOR = { a: '#5f5a52', o: '#8a7d63', b: '#6c6880', k: '#8a9188', h: '#6e685c', t: '#7e9aa0', l: '#7b6860', c: '#666666' };
  const FURN = { D: '#7a5a3a', B: '#8a8cae', F: '#c3c7cb', T: '#6e4f35', S: '#7d4a4a', W: '#4a3a2c', X: '#d4d8da', E: '#5a2323', '#': '#b7b1a0' };

  H.buildWorld = function (scene) {
    const items = {}; // key -> list of instances
    const add = (k, it) => (items[k] = items[k] || []).push(it);
    for (let y = 0; y < H.H; y++) for (let x = 0; x < H.W; x++) {
      const c = H.tile(x, y), cx = x + 0.5, cz = y + 0.5;
      const fl = H.floorChar(x, y);
      if (fl) add('f' + fl, { x: cx, y: 0, z: cz });
      if (H.SOLID[c]) { const h = H.SOLID[c]; add('s' + c, { x: cx, y: h / 2, z: cz, sy: h }); }
    }
    const planeGeo = new THREE.PlaneGeometry(1, 1); planeGeo.rotateX(-Math.PI / 2);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    let seed = 7;
    Object.keys(items).forEach(k => {
      const kind = k[0], ch = k.slice(1);
      const m = kind === 'f' ? mat(FLOOR[ch], seed += 11, 140) : mat(FURN[ch], seed += 11, ch === '#' ? 220 : 120, true);
      const geo = kind === 'f' ? planeGeo : boxGeo;
      const mesh = new THREE.InstancedMesh(geo, m, items[k].length);
      const d = new THREE.Object3D();
      items[k].forEach((it, i) => {
        d.position.set(it.x, it.y, it.z); d.scale.set(1, it.sy || 1, 1); d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    });
    // ceiling
    const cg = new THREE.PlaneGeometry(H.W, H.H); cg.rotateX(Math.PI / 2);
    const ct = sketchTex('#3a3731', '#000', 260, 99, false); ct.repeat.set(H.W / 2, H.H / 2);
    const ceil = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ map: ct }));
    ceil.position.set(H.W / 2, 2.7, H.H / 2); scene.add(ceil);

    // lighting: very dim ambient, a few weak room lamps
    H.ambient = new THREE.AmbientLight(0x2a2c3c, 1.0); scene.add(H.ambient);
    const lamp = (x, y, z, col, i, dist) => { const l = new THREE.PointLight(col, i, dist, 1.6); l.position.set(x, y, z); scene.add(l); return l; };
    if (H.MAPNAME === 'arena') {
      H.lamps = {};
      [[9, 7], [18, 7], [27, 7], [9, 19], [18, 19], [27, 19], [18, 13]].forEach(([x, z], i) => { H.lamps['arena' + i] = lamp(x, 2.3, z, 0xffd8a8, 0.55, 13); });
    } else H.lamps = {
      office: lamp(3.5, 2.2, 3.5, 0xffd49a, 0.9, 8),
      hall: lamp(11.5, 2.3, 7.5, 0xffe4b8, 0.55, 12),
      living: lamp(11.5, 2.3, 12, 0xffc98a, 0.35, 8),
      bedroom: lamp(11, 2.3, 3.5, 0xffc98a, 0.45, 8),
      kitchen: lamp(19, 2.3, 3.5, 0xe8f0e0, 0.6, 8),
      bath: lamp(3.5, 2.3, 12.5, 0xdff0f4, 0.5, 7),
      storage: lamp(21, 2.3, 12.5, 0xd8d0c0, 0.4, 7)
    };
  };
})(window.H = window.H || {});

/* Phase-1 wayfinding: hanging sign in every doorway (readable from both sides) + front door sign. */
(function (H) {
  function labelTex(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = '#1a1814'; g.fillRect(0, 0, 256, 80);
    g.strokeStyle = '#e8dfc4'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 70);
    g.fillStyle = '#f3ecd0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 38; g.font = 'bold ' + size + 'px monospace';
    while (g.measureText(text).width > 224 && size > 14) { size -= 2; g.font = 'bold ' + size + 'px monospace'; }
    g.fillText(text.toUpperCase(), 128, 42);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; return t;
  }
  H.addSigns = function (scene) {
    const mk = text => new THREE.MeshBasicMaterial({ map: labelTex(text), fog: false, color: 0xd6d6d6 });
    const lintelGeo = new THREE.BoxGeometry(1, 0.7, 1), lintelMat = new THREE.MeshLambertMaterial({ color: 0x8f8a7c });
    const small = new THREE.PlaneGeometry(0.94, 0.29), blade = new THREE.PlaneGeometry(2.0, 0.62);
    // doorways: gaps in wall rows 6 (rooms above) and 9 (rooms below)
    for (const wy of [6, 9]) for (let x = 0; x < H.W; x++) {
      if (H.tile(x, wy) !== 'h') continue;
      const room = H.floorChar(x, wy === 6 ? wy - 1 : wy + 1);
      if (!room) continue;
      const name = H.ROOMS[room], north = wy === 6;
      // header above the door, with the room name on both faces
      const l = new THREE.Mesh(lintelGeo, lintelMat); l.position.set(x + 0.5, 2.35, wy + 0.5); scene.add(l);
      const m = mk(name);
      const s1 = new THREE.Mesh(small, m); s1.position.set(x + 0.5, 2.35, wy + 1.02); scene.add(s1);               // faces south
      const s2 = new THREE.Mesh(small, m); s2.position.set(x + 0.5, 2.35, wy - 0.02); s2.rotation.y = Math.PI; scene.add(s2); // faces north
      // hanging blade in the hallway so it reads while walking along the hall (arrow points at the door)
      const bm = mk((north ? '↑ ' : '↓ ') + name);
      const hz = 8.0;
      const b1 = new THREE.Mesh(blade, bm); b1.position.set(x + 0.5 - 0.03, 2.3, hz); b1.rotation.y = -Math.PI / 2; scene.add(b1);
      const b2 = new THREE.Mesh(blade, bm); b2.position.set(x + 0.5 + 0.03, 2.3, hz); b2.rotation.y = Math.PI / 2; scene.add(b2);
    }
    // front door: sign on the east face of the entrance wall tile
    for (let y = 0; y < H.H; y++) if (H.tile(0, y) === 'E') {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.31), mk('Front door'));
      s.position.set(1.02, 1.9, y + 0.5); s.rotation.y = Math.PI / 2; scene.add(s);
    }
  };
})(window.H = window.H || {});
