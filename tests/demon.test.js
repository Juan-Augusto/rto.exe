const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadHouse } = require('./load');

// tile centre helpers: tile (x, y) has centre (x + 0.5, y + 0.5)
const tileOf = p => [Math.floor(p.x), Math.floor(p.z)];
const DT = 0.1;

// player object as the AI reads it
function player(x, z, extra = {}) {
  return { x, z, noise: 0, crouch: false, sprint: false, hidden: false, breath: 100, peek: false, ...extra };
}

// walls off rows 7-8 completely: splits the house into the top rooms and the bottom corridors
function sealHallway(H) {
  for (let y = 7; y <= 8; y++) for (let x = 0; x < H.W; x++) H.grid[y][x] = '#';
}

describe('H.findPath (A* on the tile grid)', () => {
  test('finds a path between two walkable tiles (office to bedroom)', () => {
    const H = loadHouse();
    const path = H.findPath(2.5, 4.5, 13.5, 2.5);
    assert.ok(path.length > 0, 'expected a non-empty path');
    const last = path[path.length - 1];
    assert.deepEqual([last.x, last.z], [13.5, 2.5], 'path should end at the target tile centre');
  });

  test('every waypoint is on a non-solid tile', () => {
    const H = loadHouse();
    for (const p of H.findPath(2.5, 4.5, 20.5, 12.5)) {
      const [tx, ty] = tileOf(p);
      assert.equal(H.isSolid(tx, ty), false, `waypoint on solid tile ${tx},${ty}`);
    }
  });

  test('consecutive waypoints are 8-neighbour steps (no jumps)', () => {
    const H = loadHouse();
    const path = H.findPath(2.5, 4.5, 21.5, 16.5);
    let prev = { x: 2.5, z: 4.5 };
    for (const p of path) {
      const [px, py] = tileOf(prev), [cx, cy] = tileOf(p);
      assert.ok(Math.abs(cx - px) <= 1 && Math.abs(cy - py) <= 1, `step ${px},${py} -> ${cx},${cy} is not adjacent`);
      prev = p;
    }
  });

  test('no path through walls: returns [] when the only route is walled off', () => {
    const H = loadHouse();
    assert.ok(H.findPath(2.5, 4.5, 13.5, 2.5).length > 0, 'sanity: route exists before sealing');
    sealHallway(H);
    assert.equal(H.findPath(2.5, 4.5, 13.5, 2.5).length, 0);
  });

  test('path never enters a wall tile even when the wall is the direct line', () => {
    const H = loadHouse();
    // bedroom (x 8-14) is behind the solid wall at x=7; path must detour through the doorway at (11,6)
    const path = H.findPath(5.5, 2.5, 9.5, 2.5);
    assert.ok(path.length > 0);
    for (const p of path) assert.equal(H.isSolid(...tileOf(p)), false);
    assert.ok(path.some(p => tileOf(p)[1] >= 6), 'route must leave the office through a door');
  });

  test('closed door: A* routes through the door tile and sight is blocked by it', () => {
    const H = loadHouse();
    // office door at (3,6) is closed. Doors are not pathing obstacles: the demon paths through and opens them
    H.doorShut = (x, y) => x === 3 && y === 6;
    const path = H.findPath(2.5, 4.5, 3.5, 8.5);
    assert.ok(path.some(p => p.x === 3.5 && p.z === 6.5), 'path should cross the closed door tile');
    assert.equal(H.blocksSight(3, 6, false), true, 'closed door blocks line of sight');
    assert.equal(H.hasLOS(2.5, 4.5, 3.5, 8.5, false), false);
  });

  test('returns the empty path when start equals target', () => {
    const H = loadHouse();
    assert.equal(H.findPath(2.5, 4.5, 2.5, 4.5).length, 0);
  });
});

describe('H.updateDemon state machine', () => {
  test('patrol -> chase when the player is in sight', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    d.yaw = -Math.PI / 2; // facing +x, toward the player
    const P = player(6.5, 4.5);
    let state = d.state;
    for (let i = 0; i < 100 && state !== 'chase'; i++) {
      H.updateDemon(d, DT, P, { menace: 0 });
      state = d.state;
    }
    assert.equal(state, 'chase');
    assert.equal(d.sees, true);
  });

  test('chase -> search after losing sight for more than 3 s', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    d.state = 'chase';
    d.lastKnown = { x: 2.5, z: 4.5 }; // where it last saw the player; it stays here
    const P = player(15.5, 2.5); // behind walls, out of sight and out of hearing
    let state = d.state;
    for (let i = 0; i < 100 && state === 'chase'; i++) {
      H.updateDemon(d, DT, P, { menace: 0 });
      state = d.state;
    }
    assert.equal(state, 'search');
    assert.equal(d.sees, false);
  });

  test('chase keeps going while the player is still visible', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    d.state = 'chase';
    d.yaw = -Math.PI / 2;
    const P = player(6.5, 4.5);
    for (let i = 0; i < 40; i++) H.updateDemon(d, DT, P, { menace: 0 });
    assert.equal(d.state, 'chase');
    assert.ok(d.lostT === 0);
  });

  test('patrol -> investigate when a noise is heard through the house (no sight)', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    d.yaw = Math.PI / 2; // facing away from the hallway, so the player is not in view
    const P = player(10.5, 7.5, { noise: 1 }); // loud action in the hallway, around the wall
    H.updateDemon(d, DT, P, { menace: 0 });
    assert.equal(d.sees, false);
    assert.equal(d.state, 'investigate');
    assert.deepEqual([d.target.x, d.target.z], [10.5, 7.5]);
  });

  test('noise out of hearing range is ignored', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    const P = player(20.5, 13.5, { noise: 0.2 }); // far corner, path distance well above 0.2 * 13
    H.updateDemon(d, DT, P, { menace: 0 });
    assert.equal(d.heard, false);
    assert.equal(d.state, 'patrol');
  });

  test('deaf flag stops hearing (dev flag path)', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    const P = player(10.5, 7.5, { noise: 1 });
    H.updateDemon(d, DT, P, { menace: 0, flags: { deaf: true } });
    assert.equal(d.state, 'patrol');
  });

  test('chase -> caught when the demon reaches the player in sight', () => {
    const H = loadHouse();
    const d = H.makeDemon(2.5, 4.5);
    d.state = 'chase';
    d.yaw = 0;
    const P = player(3.0, 4.5);
    let result = null;
    for (let i = 0; i < 20 && result === null; i++) result = H.updateDemon(d, DT, P, { menace: 0 });
    assert.equal(result, 'caught');
  });

  test('closed door: demon holds still while opening it (doorHold)', () => {
    const H = loadHouse();
    const d = H.makeDemon(3.5, 7.5);
    d.state = 'chase';
    d.lastKnown = { x: 3.5, z: 3.5 }; // route north through the office door at (3,6)
    d.doorHold = 0.9;
    const P = player(20.5, 13.5);
    H.updateDemon(d, DT, P, { menace: 0 });
    assert.deepEqual([d.x, d.z], [3.5, 7.5], 'no movement while doorHold > 0');
    assert.ok(Math.abs(d.doorHold - 0.8) < 1e-9);
  });
});

describe('H.updateBreath (hiding)', () => {
  const hiddenP = (breath, extra = {}) => ({ hidden: true, breath, peek: false, noise: 0, burstT: 0, ...extra });

  test('breath drains while hidden with the demon within 8 tiles', () => {
    const H = loadHouse();
    const P = hiddenP(50);
    H.updateBreath(P, { dist: 3, state: 'patrol' }, {}, DT);
    assert.ok(Math.abs(P.breath - 49.4) < 1e-9, `got ${P.breath}`);
  });

  test('breath recovers while hidden with the demon far away', () => {
    const H = loadHouse();
    const P = hiddenP(50);
    H.updateBreath(P, { dist: 20, state: 'patrol' }, {}, DT);
    assert.ok(Math.abs(P.breath - 52.2) < 1e-9, `got ${P.breath}`);
  });

  test('running out of breath while hidden makes you gasp (noise 0.7)', () => {
    const H = loadHouse();
    const P = hiddenP(0);
    H.updateBreath(P, { dist: 3, state: 'patrol' }, {}, DT);
    assert.equal(P.breath, 0);
    assert.equal(P.noise, 0.7);
  });
});
