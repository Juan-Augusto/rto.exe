/* House layout. 1 tile = 1 metre. Lowercase = floor (room type), uppercase/# = solid.
   o office  b bedroom  k kitchen  h hallway  t bathroom  l living  c storage
   D desk  B bed  F kitchen counter  T table  S sofa  W wardrobe  X tub  E front door  # wall */
(function (H) {
  const ROWS = [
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
  H.W = ROWS[0].length;
  H.H = ROWS.length;
  H.grid = ROWS.map(r => r.split(''));
  // solid tile heights (metres)
  H.SOLID = { '#': 2.7, E: 2.7, D: 0.78, B: 0.55, F: 0.95, T: 0.78, S: 0.6, W: 2.1, X: 0.55 };
  H.ROOMS = { o: 'Office', b: 'Bedroom', k: 'Kitchen', h: 'Hallway', t: 'Bathroom', l: 'Living room', c: 'Storage' };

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
  H.START = { x: 3.5, z: 4.5, yaw: Math.PI }; // office, facing south toward the door
})(window.H = window.H || {});
