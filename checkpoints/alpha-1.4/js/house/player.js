/* First-person player: look, move, collide against the tile grid, crouch, sprint, noise level. */
(function (H) {
  const R = 0.28; // body radius
  const blocked = (x, z) => {
    for (const dx of [-R, R]) for (const dz of [-R, R])
      if (H.isSolid(Math.floor(x + dx), Math.floor(z + dz)) || (H.doorShut && H.doorShut(Math.floor(x + dx), Math.floor(z + dz)))) return true;
    return false;
  };
  H.makePlayer = function () {
    return {
      x: H.START.x, z: H.START.z, yaw: H.START.yaw, pitch: 0,
      eye: 1.65, crouch: false, sprint: false, moving: false,
      noise: 0, // 0..1, what the demon will hear (phase 2)
      stride: 0, bob: 0
    };
  };
  H.updatePlayer = function (p, dt, keys) {
    p.crouch = !!(keys.KeyC || keys.ControlLeft);
    p.sprint = !!keys.ShiftLeft && !p.crouch;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const len = Math.hypot(f, s) || 1; f /= len; s /= len;
    const speed = (p.crouch ? 1.0 : p.sprint ? 3.7 : 2.0) * (p.speedMul || 1) * (p.coffeeMul || 1);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const mx = (fx * f + rx * s) * speed * dt, mz = (fz * f + rz * s) * speed * dt;
    const ox = p.x, oz = p.z;
    if (p.noclip) { p.x = Math.max(0.3, Math.min(H.W - 0.3, p.x + mx)); p.z = Math.max(0.3, Math.min(H.H - 0.3, p.z + mz)); }
    else {
      if (!blocked(p.x + mx, p.z)) p.x += mx;
      if (!blocked(p.x, p.z + mz)) p.z += mz;
    }
    const moved = Math.hypot(p.x - ox, p.z - oz);
    p.moving = moved > 1e-4;
    p.noise = !p.moving ? 0 : Math.min(1, (p.crouch ? 0.1 : p.sprint ? 1 : 0.4) * (p.noiseMul || 1));
    p.stepped = false;
    if (p.moving) {
      const prev = p.stride; p.stride += moved;
      const stepLen = p.sprint ? 1.2 : p.crouch ? 0.8 : 1.0;
      if (Math.floor(p.stride / stepLen) !== Math.floor(prev / stepLen)) p.stepped = true;
      p.bob += moved * (p.sprint ? 7 : 6);
    }
    const targetEye = p.crouch ? 1.0 : 1.65;
    p.eye += (targetEye - p.eye) * Math.min(1, dt * 10);
  };
})(window.H = window.H || {});
