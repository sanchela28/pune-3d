// Lightweight 2D top-down minimap drawn from city.json.
export function createMinimap(city) {
  const size = 190, pad = 10;
  const cv = document.createElement('canvas');
  cv.className = 'minimap';
  cv.width = cv.height = size;
  Object.assign(cv.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: 20,
    borderRadius: '12px', border: '1px solid rgba(255,255,255,.14)',
    boxShadow: '0 6px 24px rgba(0,0,0,.5)', background: '#0b1018',
  });
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const b = city.meta.bounds;
  const w = b.maxx - b.minx, h = b.maxz - b.minz;
  const scale = (size - pad * 2) / Math.max(w, h);
  const ox = pad + ((Math.max(w, h) - w) / 2) * scale;
  const oz = pad + ((Math.max(w, h) - h) / 2) * scale;
  const toPx = (x, z) => [ox + (x - b.minx) * scale, oz + (z - b.minz) * scale];

  // static layer (buildings + roads + landmarks) rendered once to an offscreen
  const base = document.createElement('canvas'); base.width = base.height = size;
  const bc = base.getContext('2d');
  bc.fillStyle = '#0b1018'; bc.fillRect(0, 0, size, size);
  // buildings
  bc.fillStyle = 'rgba(150,170,200,.28)';
  const isFullCity = !!city.meta.full_city;
  const bldStep = isFullCity ? 5 : 1; // sample every Nth building for full city
  for (let i = 0; i < city.buildings.length; i += bldStep) {
    const bd = city.buildings[i];
    let bx, bz;
    if (Array.isArray(bd) && bd.length === 5) { bx = bd[0]; bz = bd[1]; }
    else { bx = bd.f[0][0]; bz = bd.f[0][1]; }
    const [px, pz] = toPx(bx, bz);
    bc.fillRect(px, pz, isFullCity ? 0.8 : 1.3, isFullCity ? 0.8 : 1.3);
  }
  // roads
  bc.strokeStyle = 'rgba(120,140,170,.5)'; bc.lineWidth = 0.7;
  for (const r of city.roads) {
    bc.beginPath();
    r.pts.forEach((p, i) => { const [px, pz] = toPx(p[0], p[1]); i ? bc.lineTo(px, pz) : bc.moveTo(px, pz); });
    bc.stroke();
  }
  // landmarks
  for (const lm of city.landmarks) {
    const [px, pz] = toPx(lm.c[0], lm.c[1]);
    bc.fillStyle = lm.type === 'fort' ? '#ffb24d' : lm.type === 'palace' ? '#ff6a4d' : '#ffd36a';
    bc.beginPath(); bc.arc(px, pz, lm.type === 'fort' ? 4 : 2.4, 0, 7); bc.fill();
  }

  function update(camPos, camDir) {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(base, 0, 0);
    const [px, pz] = toPx(camPos.x, camPos.z);
    const ang = Math.atan2(camDir.z, camDir.x);
    // view cone
    ctx.save(); ctx.translate(px, pz); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255,178,77,.22)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 34, -0.5, 0.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    // camera dot
    ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.arc(px, pz, 3.2, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
  return { update };
}
