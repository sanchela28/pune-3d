import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---- geometry helpers (world coords: footprint [x,z] -> world x,z) ----
function edgeBox(x1, z1, x2, z2, h, thick, yBase) {
  const len = Math.hypot(x2 - x1, z2 - z1) || 0.01;
  const g = new THREE.BoxGeometry(len, h, thick);
  g.translate(0, h / 2, 0);
  g.rotateY(-Math.atan2(z2 - z1, x2 - x1));
  g.translate((x1 + x2) / 2, yBase, (z1 + z2) / 2);
  return g;
}
function polyShapeGeo(poly, y) {
  const s = new THREE.Shape();
  poly.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}
function polyBBox(poly) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  return { minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs) };
}

// ---------- FORT (Shaniwar Wada) ----------
function buildFort(poly) {
  const group = new THREE.Group();
  const WALL_H = 9, THICK = 3.2;
  const stone = new THREE.MeshStandardMaterial({ color: '#8a7257', roughness: 0.95 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: '#6f5a42', roughness: 0.98 });

  // raised interior plinth
  const plinth = new THREE.Mesh(polyShapeGeo(poly, 0), new THREE.MeshStandardMaterial({ color: '#5c4a38', roughness: 1 }));
  plinth.position.y = 1.4; plinth.receiveShadow = true; group.add(plinth);

  // walls + battlements per edge
  const wallGeos = [], merlonGeos = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % n];
    wallGeos.push(edgeBox(x1, z1, x2, z2, WALL_H, THICK, 0));
    // crenellations along top
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const step = 3.0, mw = 1.7, mh = 1.8;
    const count = Math.floor(len / step);
    for (let k = 0; k <= count; k++) {
      const t = (k * step + step / 2) / len;
      if (t > 1) break;
      const mx = x1 + (x2 - x1) * t, mz = z1 + (z2 - z1) * t;
      const g = new THREE.BoxGeometry(mw, mh, THICK + 0.3);
      g.translate(0, mh / 2, 0); g.rotateY(-ang); g.translate(mx, WALL_H, mz);
      merlonGeos.push(g);
    }
  }
  const wall = new THREE.Mesh(mergeGeometries(wallGeos, false), stone);
  wall.castShadow = wall.receiveShadow = true; group.add(wall);
  const merlons = new THREE.Mesh(mergeGeometries(merlonGeos, false), stone);
  merlons.castShadow = true; group.add(merlons);

  // bastions (round towers) at sharp corners
  const bastGeos = [];
  for (let i = 0; i < n; i++) {
    const a = poly[(i - 1 + n) % n], b = poly[i], c = poly[(i + 1) % n];
    const v1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const v2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = Math.abs(v2 - v1); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > 0.6) {
      const g = new THREE.CylinderGeometry(THICK * 1.5, THICK * 1.7, WALL_H + 1.5, 14);
      g.translate(b[0], (WALL_H + 1.5) / 2, b[1]);
      bastGeos.push(g);
    }
  }
  if (bastGeos.length) {
    const bast = new THREE.Mesh(mergeGeometries(bastGeos, false), stoneDark);
    bast.castShadow = true; group.add(bast);
  }

  // main gate (Delhi Darwaza) at the northernmost vertex
  let gi = 0; for (let i = 1; i < n; i++) if (poly[i][1] < poly[gi][1]) gi = i;
  const gp = poly[gi];
  const gate = new THREE.Group();
  for (const dx of [-5.5, 5.5]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, WALL_H + 7, 16), stone);
    tw.position.set(gp[0] + dx, (WALL_H + 7) / 2, gp[1]); tw.castShadow = true; gate.add(tw);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#b08d5a', roughness: 0.8 }));
    dome.position.set(gp[0] + dx, WALL_H + 7, gp[1]); gate.add(dome);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(14, 4, THICK + 1.5), stone);
  lintel.position.set(gp[0], WALL_H + 2, gp[1]); lintel.castShadow = true; gate.add(lintel);
  group.add(gate);

  return group;
}

// ---------- TEMPLE (nagara shikhara) ----------
function buildTemple(poly, c) {
  const bb = polyBBox(poly);
  const sz = Math.max(6, Math.min(16, Math.min(bb.maxx - bb.minx, bb.maxz - bb.minz) || 8));
  const g = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: '#d9c29a', roughness: 0.9 });
  const saffron = new THREE.MeshStandardMaterial({ color: '#e08a2e', roughness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f4c04a', roughness: 0.4, metalness: 0.5 });

  const baseH = sz * 0.55;
  const base = new THREE.Mesh(new THREE.BoxGeometry(sz, baseH, sz), cream);
  base.position.y = baseH / 2; base.castShadow = base.receiveShadow = true; g.add(base);

  // curvilinear spire: stacked tapering cylinders
  const spireH = sz * 1.4; const seg = 5;
  for (let i = 0; i < seg; i++) {
    const r0 = sz * 0.42 * (1 - i / seg), r1 = sz * 0.42 * (1 - (i + 1) / seg);
    const h = spireH / seg;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), saffron);
    t.position.y = baseH + h * (i + 0.5); t.castShadow = true; g.add(t);
  }
  // amalaka + kalash
  const amal = new THREE.Mesh(new THREE.TorusGeometry(sz * 0.12, sz * 0.05, 8, 14), gold);
  amal.rotation.x = Math.PI / 2; amal.position.y = baseH + spireH; g.add(amal);
  const kalash = new THREE.Mesh(new THREE.SphereGeometry(sz * 0.09, 10, 8), gold);
  kalash.position.y = baseH + spireH + sz * 0.12; g.add(kalash);

  g.position.set(c[0], 0, c[1]);
  return g;
}

// ---------- PALACE (Lal Mahal) ----------
function buildPalace(poly, c) {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#9c3b2e', roughness: 0.9 });
  const trim = new THREE.MeshStandardMaterial({ color: '#c96a4a', roughness: 0.85 });
  const H = 13;
  const body = new THREE.Mesh(polyShapeGeo(poly, 0), red);
  // extrude: use ExtrudeGeometry instead for height
  const s = new THREE.Shape();
  poly.forEach(([x, z], i) => (i ? s.lineTo(x - c[0], -(z - c[1])) : s.moveTo(x - c[0], -(z - c[1]))));
  const eg = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false });
  eg.rotateX(-Math.PI / 2);
  const palace = new THREE.Mesh(eg, red);
  palace.position.set(c[0], 0, c[1]); palace.castShadow = palace.receiveShadow = true; g.add(palace);
  // chhatri (domed kiosk) on top center
  const bb = polyBBox(poly);
  const r = Math.max(2.5, Math.min(5, (bb.maxx - bb.minx) * 0.18));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 5, 8), trim);
    col.position.set(c[0] + Math.cos(a) * r, H + 2.5, c[1] + Math.sin(a) * r); g.add(col);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r + 0.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#e0b24a', roughness: 0.5, metalness: 0.3 }));
  dome.position.set(c[0], H + 5, c[1]); dome.castShadow = true; g.add(dome);
  return g;
}

export function buildLandmarks(scene, city, makeLabel) {
  const labels = [];
  for (const lm of city.landmarks) {
    let obj = null;
    if (lm.type === 'fort') obj = buildFort(lm.poly);
    else if (lm.type === 'temple') obj = buildTemple(lm.poly, lm.c);
    else if (lm.type === 'palace') obj = buildPalace(lm.poly, lm.c);
    if (obj) scene.add(obj);
    // label
    const icon = lm.type === 'fort' ? '🏰' : lm.type === 'palace' ? '🏯' : '🛕';
    const yTop = lm.type === 'fort' ? 24 : 20;
    const lab = makeLabel(icon + ' ' + lm.name, 'landmark');
    lab.position.set(lm.c[0], yTop, lm.c[1]);
    scene.add(lab); labels.push(lab);
  }
  return labels;
}
