// Fast building collision via a rasterized occupancy grid.
// blocked(x,z) -> true if that world point is inside a building/landmark.
export function createCollision(city) {
  // full-city mode: skip collision (102K buildings across 25km = grid too large)
  if (city.meta.full_city) {
    return {
      blocked() { return false; },
      nearestFree(x, z) { return { x, z }; },
    };
  }
  const b = city.meta.bounds, pad = 60, CELL = 2;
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
  // nearest open point (spiral search) — used to un-stick a spawn inside a building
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
