// Minimap: dual mode — zoomed-out city overview + zoomed-in local view showing roads
export function createMinimap(city) {
  const size = 200;
  const cv = document.createElement('canvas');
  cv.className = 'minimap';
  cv.width = cv.height = size;
  Object.assign(cv.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: 20,
    borderRadius: '12px', border: '2px solid rgba(255,255,255,.25)',
    boxShadow: '0 6px 24px rgba(0,0,0,.55)', background: '#0d1420',
    cursor: 'pointer',
  });
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const b = city.meta.bounds;
  const worldW = b.maxx - b.minx, worldH = b.maxz - b.minz;

  // full-city base layer (rendered once)
  const pad = 8;
  const fullScale = (size - pad * 2) / Math.max(worldW, worldH);
  const fullOx = pad + ((Math.max(worldW, worldH) - worldW) / 2) * fullScale;
  const fullOz = pad + ((Math.max(worldW, worldH) - worldH) / 2) * fullScale;
  const toPxFull = (x, z) => [fullOx + (x - b.minx) * fullScale, fullOz + (z - b.minz) * fullScale];

  const baseCanvas = document.createElement('canvas'); baseCanvas.width = baseCanvas.height = size;
  const bc = baseCanvas.getContext('2d');
  bc.fillStyle = '#0d1420'; bc.fillRect(0, 0, size, size);
  const isFC = !!city.meta.full_city;
  // buildings
  bc.fillStyle = 'rgba(140,160,190,.25)';
  const bStep = isFC ? 5 : 1;
  for (let i = 0; i < city.buildings.length; i += bStep) {
    const bd = city.buildings[i];
    const bx = Array.isArray(bd) ? bd[0] : bd.f[0][0];
    const bz = Array.isArray(bd) ? bd[1] : bd.f[0][1];
    const [px, pz] = toPxFull(bx, bz);
    bc.fillRect(px, pz, isFC ? 0.8 : 1.3, isFC ? 0.8 : 1.3);
  }
  // roads
  bc.strokeStyle = 'rgba(120,140,170,.45)'; bc.lineWidth = 0.6;
  for (const r of city.roads) {
    bc.beginPath();
    r.pts.forEach((p, i) => { const [px, pz] = toPxFull(p[0], p[1]); i ? bc.lineTo(px, pz) : bc.moveTo(px, pz); });
    bc.stroke();
  }
  // landmarks
  for (const lm of city.landmarks) {
    const [px, pz] = toPxFull(lm.c[0], lm.c[1]);
    bc.fillStyle = lm.type === 'fort' ? '#ffb24d' : lm.type === 'palace' ? '#ff6a4d' : '#ffd36a';
    bc.beginPath(); bc.arc(px, pz, lm.type === 'fort' ? 3.5 : 2, 0, 7); bc.fill();
  }

  let localMode = true; // start zoomed in

  // click to toggle zoom level
  cv.addEventListener('click', () => { localMode = !localMode; });

  // area name lookup from station/area POIs
  const areaPois = (city.pois || []).filter(p => p.k === 'station' || p.k === 'suburb');
  let _areaName = '', _areaX = 0, _areaZ = 0;
  function findArea(x, z) {
    if (Math.abs(x - _areaX) < 80 && Math.abs(z - _areaZ) < 80) return _areaName;
    _areaX = x; _areaZ = z;
    let best = Infinity, name = '';
    for (const p of areaPois) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; name = p.n; }
    }
    _areaName = name;
    return name;
  }

  // spatial index for nearby roads (grid-based lookup)
  const roadGrid = {};
  const gridCell = 200;
  for (const r of city.roads) {
    for (const p of r.pts) {
      const key = `${(p[0] / gridCell) | 0},${(p[1] / gridCell) | 0}`;
      if (!roadGrid[key]) roadGrid[key] = [];
      roadGrid[key].push(r);
    }
  }
  function getNearbyRoads(x, z, radius) {
    const roads = new Set();
    const r = Math.ceil(radius / gridCell);
    const gx = (x / gridCell) | 0, gz = (z / gridCell) | 0;
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const cell = roadGrid[`${gx + dx},${gz + dz}`];
        if (cell) cell.forEach(rd => roads.add(rd));
      }
    }
    return roads;
  }

  // nearby landmarks for local view
  function getNearbyLandmarks(x, z, radius) {
    const result = [];
    for (const lm of city.landmarks) {
      const dx = lm.c[0] - x, dz = lm.c[1] - z;
      if (Math.abs(dx) < radius && Math.abs(dz) < radius) result.push(lm);
    }
    return result;
  }

  function update(camPos, camDir) {
    ctx.clearRect(0, 0, size, size);

    if (!localMode) {
      // --- full city overview ---
      ctx.drawImage(baseCanvas, 0, 0);
      const [px, pz] = toPxFull(camPos.x, camPos.z);
      const ang = Math.atan2(camDir.z, camDir.x);
      // view cone
      ctx.save(); ctx.translate(px, pz); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255,178,77,.2)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 30, -0.5, 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
      // camera dot
      ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.arc(px, pz, 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      // area name at bottom
      const area = findArea(camPos.x, camPos.z);
      if (area) {
        ctx.fillStyle = 'rgba(13,20,32,.8)';
        ctx.fillRect(0, size - 22, size, 22);
        ctx.fillStyle = '#ffb24d';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('📍 ' + area, size / 2, size - 7, size - 12);
      }
      return;
    }

    // --- local zoomed view (roads + buildings nearby) ---
    const viewRadius = 300; // world units visible
    const localScale = size / (viewRadius * 2);
    const half = size / 2;
    const cx = camPos.x, cz = camPos.z;
    const toPxLocal = (x, z) => [half + (x - cx) * localScale, half + (z - cz) * localScale];

    // dark background
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, size, size);

    // nearby buildings
    ctx.fillStyle = 'rgba(100,120,150,.35)';
    const bRange = viewRadius + 50;
    const bStartX = Math.max(0, Math.floor((cx - bRange - b.minx) / 20));
    for (let i = 0; i < city.buildings.length; i += (isFC ? 2 : 1)) {
      const bd = city.buildings[i];
      const bx = Array.isArray(bd) ? bd[0] : bd.f[0][0];
      const bz = Array.isArray(bd) ? bd[1] : bd.f[0][1];
      if (Math.abs(bx - cx) > bRange || Math.abs(bz - cz) > bRange) continue;
      const bw = Array.isArray(bd) ? bd[2] : 6;
      const bdd = Array.isArray(bd) ? bd[3] : 6;
      const [px, pz] = toPxLocal(bx - bw / 2, bz - bdd / 2);
      const pw = bw * localScale, ph = bdd * localScale;
      ctx.fillRect(px, pz, Math.max(pw, 1.5), Math.max(ph, 1.5));
    }

    // nearby roads — thicker, colored by type
    const nearRoads = getNearbyRoads(cx, cz, viewRadius + 100);
    for (const r of nearRoads) {
      const w = r.w || 6;
      const lineW = Math.max(1.5, w * localScale);
      ctx.strokeStyle = w > 12 ? 'rgba(220,200,140,.7)' : 'rgba(180,190,210,.55)';
      ctx.lineWidth = lineW;
      ctx.beginPath();
      let started = false;
      for (const p of r.pts) {
        if (Math.abs(p[0] - cx) > viewRadius + 50 && Math.abs(p[1] - cz) > viewRadius + 50) {
          started = false; continue;
        }
        const [px, pz] = toPxLocal(p[0], p[1]);
        if (!started) { ctx.moveTo(px, pz); started = true; }
        else ctx.lineTo(px, pz);
      }
      ctx.stroke();
    }

    // nearby landmarks as labeled dots
    const nearLM = getNearbyLandmarks(cx, cz, viewRadius);
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    for (const lm of nearLM) {
      const [px, pz] = toPxLocal(lm.c[0], lm.c[1]);
      ctx.fillStyle = '#ffd36a';
      ctx.beginPath(); ctx.arc(px, pz, 3, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillText(lm.name.slice(0, 18), px, pz - 6, 80);
    }

    // direction arrow (player heading)
    const ang = Math.atan2(camDir.z, camDir.x);
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(ang);
    // view cone
    ctx.fillStyle = 'rgba(255,178,77,.15)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 60, -0.4, 0.4); ctx.closePath(); ctx.fill();
    // direction arrow
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // center dot (player)
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.arc(half, half, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();

    // compass (N indicator)
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', half, 14);
    // small triangle for north
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.moveTo(half, 17);
    ctx.lineTo(half - 4, 23);
    ctx.lineTo(half + 4, 23);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // area name at bottom
    const area = findArea(cx, cz);
    if (area) {
      ctx.fillStyle = 'rgba(13,20,32,.8)';
      ctx.fillRect(0, size - 22, size, 22);
      ctx.fillStyle = '#ffb24d';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📍 ' + area, half, size - 7, size - 12);
    }
  }

  return { update };
}
