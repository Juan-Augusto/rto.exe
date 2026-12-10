/* House layout. 1 tile = 1 metre. Lowercase = floor (room type), uppercase/# = solid.
   o office  b bedroom  k kitchen  h hallway  t bathroom  l living  c storage
   D desk  B bed  F kitchen counter  T table  S sofa  W wardrobe  X tub  E front door  # wall */
(function (H) {
  // ?map=arena: one big open room, no interior walls, scattered pillars + tables. For testing chases.
  H.MAPNAME = new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('map') === 'arena' ? 'arena' : 'house';
  const ARENA = H.MAPNAME === 'arena';
  function arenaRows() {
    const W = 36, Hh = 26, g = [];
    for (let y = 0; y < Hh; y++) { const r = []; for (let x = 0; x < W; x++) r.push(x === 0 || y === 0 || x === W - 1 || y === Hh - 1 ? '#' : 'a'); g.push(r); }
    for (const x of [8, 17, 26]) for (const y of [6, 13, 20]) g[y][x] = 'W'; // tall pillars
    [[12, 9], [13, 9], [22, 16], [23, 16], [5, 16], [5, 17], [30, 5], [31, 5], [31, 6], [14, 21], [15, 21], [28, 12], [28, 13]].forEach(([x, y]) => { g[y][x] = 'T'; }); // low tables (crouch behind them)
    [[20, 9], [21, 9], [9, 23], [10, 23], [33, 20]].forEach(([x, y]) => { g[y][x] = 'S'; });
    return g.map(r => r.join(''));
  }
  const HOUSE_ROWS = [
    '########################', // 0
    '#oooooo#bbbbbbb#kkkkkkk#', // 1
    '#oDDooo#bbbbbbb#kFFkkkk#', // 2
    '#oooooo#bBBbbbb#kkkkkkk#', // 3
    '#oooooo#bBBbbbb#kTTkkkk#', // 4
    '#oooooo#bbbbbbb#kTTkkkk#', // 5
    '###h#######h#######h####', // 6  doors: office, bedroom, kitchen
    'Ehhhhhhhhhhhhhhhhhhhhhh#', // 7  E = front door
    '#hhhhhhhhhhhhhhhhhhhhhh#', // 8
    '###h#######h########h###', // 9  doors: bath, living, storage
    '#ttttt#llllllllll#ccccc#', // 10
    '#XXttt#llllllllll#ccccc#', // 11
    '#ttttt#llSSSlllll#cWWcc#', // 12
    '#ttttt#llllllTTll#ccccc#', // 13
    '#ttttt#llllllllll#ccccc#', // 14
    '########################'  // 15
  ];
  const ROWS = ARENA ? arenaRows() : HOUSE_ROWS;
  H.W = ROWS[0].length;
  H.H = ROWS.length;
  H.grid = ROWS.map(r => r.split(''));
  // solid tile heights (metres)
  H.SOLID = { '#': 2.7, E: 2.7, D: 0.78, B: 0.55, F: 0.95, T: 0.78, S: 0.6, W: 2.1, X: 0.55 };
  H.ROOMS = { a: 'Arena', o: 'Office', b: 'Bedroom', k: 'Kitchen', h: 'Hallway', t: 'Bathroom', l: 'Living room', c: 'Storage' };

  H.tile = (x, y) => (x < 0 || y < 0 || x >= H.W || y >= H.H) ? '#' : H.grid[y][x];
  H.isSolid = (x, y) => Object.prototype.hasOwnProperty.call(H.SOLID, H.tile(x, y));

  // floor type under a tile (furniture inherits from a neighbouring floor tile)
  H.floorChar = (x, y) => {
    const c = H.tile(x, y);
    if (/[a-z]/.test(c)) return c;
    if (c === '#' || c === 'E') return null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = H.tile(x + dx, y + dy);
      if (/[a-z]/.test(n)) return n;
    }
    return null;
  };
  H.roomAt = (wx, wz) => {
    const f = H.floorChar(Math.floor(wx), Math.floor(wz));
    return f ? H.ROOMS[f] : '—';
  };
  // hiding spots. enter = where the player/demon stands to use it, cam = camera position while hidden, yaw = view direction from inside
  H.HIDES = ARENA ? [] : [
    { id: 'wardrobe', prompt: 'Hide in the wardrobe', center: { x: 20, z: 12.5 }, enter: { x: 20, z: 13.5 }, cam: { x: 20, y: 1.45, z: 12.5 }, yaw: Math.PI, risk: 0.45, slats: 'wardrobe' },
    { id: 'bed', prompt: 'Hide under the bed', center: { x: 10, z: 4 }, enter: { x: 10, z: 5.5 }, cam: { x: 10, y: 0.3, z: 4.3 }, yaw: Math.PI, risk: 0.35, slats: 'bed' },
    { id: 'shower', prompt: 'Hide in the shower', center: { x: 2, z: 11.5 }, enter: { x: 2, z: 12.5 }, cam: { x: 2, y: 0.85, z: 11.5 }, yaw: Math.PI, risk: 0.4, slats: 'tub' }
  ];
  H.START = ARENA ? { x: 18.5, z: 14.5, yaw: 0 } : { x: 3.5, z: 4.5, yaw: Math.PI }; // office, facing south toward the door
})(window.H = window.H || {});
