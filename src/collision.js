export function createCollision(city) {
  const isFullCity = !!city.meta.full_city;
  const b = city.meta.bounds, pad = 60;

  // full-city mode: spatial hash for box buildings [cx, cz, w, d, h]
  if (isFullCity) {
    const TILE = 30;
    const hash = new Map();
    const key = (tx, tz) => tx + ',' + tz;

    for (const bd of city.buildings) {
      const cx = bd[0], cz = bd[1], hw = bd[2] / 2 + 0.5, hd = bd[3] / 2 + 0.5;
      const t0x = Math.floor((cx - hw) / TILE), t1x = Math.floor((cx + hw) / TILE);
      const t0z = Math.floor((cz - hd) / TILE), t1z = Math.floor((cz + hd) / TILE);
      for (let tx = t0x; tx <= t1x; tx++) {
        for (let tz = t0z; tz <= t1z; tz++) {
          const k = key(tx, tz);
          let list = hash.get(k);
          if (!list) { list = []; hash.set(k, list); }
          list.push(cx - hw, cz - hd, cx + hw, cz + hd);
        }
      }
    }

    function blocked(x, z) {
      const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
      const list = hash.get(key(tx, tz));
      if (!list) return false;
      for (let i = 0; i < list.length; i += 4) {
        if (x >= list[i] && z >= list[i + 1] && x <= list[i + 2] && z <= list[i + 3]) return true;
      }
      return false;
    }

    function nearestFree(x, z) {
      if (!blocked(x, z)) return { x, z };
      for (let ring = 1; ring < 40; ring++) {
        for (let a = 0; a < 360; a += 15) {
          const nx = x + Math.cos(a * Math.PI / 180) * ring * 3;
          const nz = z + Math.sin(a * Math.PI / 180) * ring * 3;
          if (!blocked(nx, nz)) return { x: nx, z: nz };
        }
      }
      return { x, z };
    }

    return { blocked, nearestFree };
  }

  // area mode: rasterized occupancy grid
  const CELL = 2;
  const minx = b.minx - pad, minz = b.minz - pad;
  const w = (b.maxx - b.minx) + pad * 2, d = (b.maxz - b.minz) + pad * 2;
  const cols = Math.ceil(w / CELL), rows = Math.ceil(d / CELL);
  const grid = new Uint8Array(cols * rows);
  const idx = (c, r) => r * cols + c;

  function pip(x, z, poly) {
    let inside = false, j = poly.length - 1;
    for (let i = 0; i < poly.length; i++) {
      const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi)) inside = !inside;
      j = i;
    }
    return inside;
  }
  function raster(poly) {
    if (poly.length < 3) return;
    let mnx = Infinity, mnz = Infinity, mxx = -Infinity, mxz = -Infinity;
    for (const [x, z] of poly) { if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (z < mnz) mnz = z; if (z > mxz) mxz = z; }
    const c0 = Math.max(0, Math.floor((mnx - minx) / CELL)), c1 = Math.min(cols - 1, Math.ceil((mxx - minx) / CELL));
    const r0 = Math.max(0, Math.floor((mnz - minz) / CELL)), r1 = Math.min(rows - 1, Math.ceil((mxz - minz) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const wx = minx + (c + 0.5) * CELL, wz = minz + (r + 0.5) * CELL;
      if (pip(wx, wz, poly)) grid[idx(c, r)] = 1;
    }
  }

  for (const bd of city.buildings) raster(bd.f);
  for (const lm of (city.landmarks || [])) raster(lm.poly);

  function blocked(x, z) {
    const c = Math.floor((x - minx) / CELL), r = Math.floor((z - minz) / CELL);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
    return grid[idx(c, r)] === 1;
  }
  function nearestFree(x, z) {
    if (!blocked(x, z)) return { x, z };
    for (let ring = 1; ring < 60; ring++) {
      for (let a = 0; a < 360; a += 20) {
        const nx = x + Math.cos(a * Math.PI / 180) * ring * CELL;
        const nz = z + Math.sin(a * Math.PI / 180) * ring * CELL;
        if (!blocked(nx, nz)) return { x: nx, z: nz };
      }
    }
    return { x, z };
  }
  return { blocked, nearestFree };
}
