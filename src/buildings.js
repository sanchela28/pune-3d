import * as THREE from 'three';

// ---------- facade palettes ----------
const STYLES = [
  { wall: '#d9cbb0', frame: '#6b5b45', glass: '#9fb8c8', shop: '#b5452f', sign: '#e0a92e', roof: '#9a9388' }, // cream residential
  { wall: '#b9c3cd', frame: '#56636f', glass: '#8fb0c4', shop: '#2f5f8a', sign: '#e6e2d8', roof: '#8e97a0' }, // blue-grey apartment
  { wall: '#cf9a74', frame: '#7a4a32', glass: '#a9c0cc', shop: '#6b8e3a', sign: '#f0d27a', roof: '#a08a76' }, // terracotta
  { wall: '#e8e6dd', frame: '#8a8a82', glass: '#b8d0dc', shop: '#c24a6a', sign: '#3a6ea5', roof: '#b0aea4' }, // white modern
  { wall: '#8096a8', frame: '#3f5160', glass: '#aacbe0', shop: '#26415a', sign: '#cfe0ec', roof: '#6f818f' }, // glass office
];
const FLOOR_H = 3.2, GROUND_H = 4.2, BAY_W = 4.0;

// ---------- canvas textures ----------
function texFloor(p) {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = p.wall; g.fillRect(0, 0, S, S);
  // slab line (floor divider)
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, S, 3);
  // window
  const m = 12, w = S - m * 2, h = S - 18;
  g.fillStyle = p.frame; g.fillRect(m - 2, 9, w + 4, h + 2);
  const grd = g.createLinearGradient(0, 9, 0, 9 + h);
  grd.addColorStop(0, shade(p.glass, 1.15)); grd.addColorStop(1, shade(p.glass, 0.7));
  g.fillStyle = grd; g.fillRect(m, 11, w, h - 2);
  // mullion
  g.fillStyle = p.frame; g.fillRect(S / 2 - 1, 11, 2, h - 2);
  return mkTex(c);
}
function texGround(p) {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = p.wall; g.fillRect(0, 0, S, S);
  // signboard strip
  g.fillStyle = p.sign; g.fillRect(2, 6, S - 4, 12);
  g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 8; i < S - 6; i += 9) g.fillRect(i, 10, 5, 4);
  // shutter / shop
  g.fillStyle = p.shop; g.fillRect(4, 22, S - 8, S - 26);
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 26; y < S - 5; y += 5) g.fillRect(4, y, S - 8, 2);
  return mkTex(c);
}
function mkTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function shade(hex, f) {
  const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString();
}

// ---------- geometry buckets ----------
function bucket() { return { pos: [], nor: [], uv: [] }; }
function pushQuad(b, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u, v) {
  // a,b bottom ; c,d top  (a-b-c / a-c-d)
  const nx = by === ay ? 0 : 0; // normal computed below
  const ex = bx - ax, ez = bz - az, len = Math.hypot(ex, ez) || 1;
  const Nx = ez / len, Nz = -ex / len;
  const n = [Nx, 0, Nz];
  const P = [[ax,ay,az],[bx,by,bz],[cx,cy,cz],[dx,dy,dz]];
  const UV = [[0,0],[u,0],[u,v],[0,v]];
  for (const tri of [[0,1,2],[0,2,3]]) for (const i of tri) {
    b.pos.push(P[i][0],P[i][1],P[i][2]); b.nor.push(n[0],n[1],n[2]); b.uv.push(UV[i][0],UV[i][1]);
  }
}
function toMesh(b, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Full-city mode: 100K+ simplified box buildings via InstancedMesh
function buildCityBuildings(scene, city) {
  const blds = city.buildings;
  const N = blds.length;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.1 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const M = new THREE.Matrix4();
  const col = new THREE.Color();
  const palettes = [
    { lo: '#c4b8a0', hi: '#a09480' },
    { lo: '#b0bcc8', hi: '#7a8a9a' },
    { lo: '#c8a888', hi: '#9a7a60' },
    { lo: '#d8d6cc', hi: '#a8a69c' },
    { lo: '#8898a8', hi: '#5a6a7a' },
  ];

  for (let i = 0; i < N; i++) {
    const b = blds[i]; // [cx, cz, w, d, h]
    const cx = b[0], cz = b[1], w = b[2], d = b[3], h = b[4];
    M.makeScale(w, h, d);
    M.setPosition(cx, h / 2, cz);
    mesh.setMatrixAt(i, M);

    const p = palettes[i % palettes.length];
    const t = Math.min(1, h / 45);
    col.set(p.lo).lerp(new THREE.Color(p.hi), t);
    col.multiplyScalar(0.85 + (((i * 7) % 100) / 100) * 0.3);
    mesh.setColorAt(i, col);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

export function buildTexturedBuildings(scene, city) {
  // full-city mode: simplified box array
  if (city.meta.full_city && Array.isArray(city.buildings[0])) {
    return buildCityBuildings(scene, city);
  }

  // original textured facade mode for small areas
  const upper = STYLES.map(bucket), ground = STYLES.map(bucket);
  const roofPos = [], roofCol = [];
  const tankPos = [], tankCol = [];
  const rng = mulberry32(7);

  for (const bd of city.buildings) {
    const f = bd.f; if (f.length < 3) continue;
    const h = bd.h;
    // pick style
    let si = h > 26 ? (rng() < 0.6 ? 4 : (rng() * 4 | 0)) : (rng() * 4 | 0);
    const gH = Math.min(GROUND_H, h);
    const upH = Math.max(0, h - gH);
    const upFloors = Math.max(1, Math.round(upH / FLOOR_H));

    for (let i = 0; i < f.length; i++) {
      const [x1, z1] = f[i], [x2, z2] = f[(i + 1) % f.length];
      const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.4) continue;
      const bays = Math.max(1, Math.round(len / BAY_W));
      // ground band
      pushQuad(ground[si], x1, 0, z1, x2, 0, z2, x2, gH, z2, x1, gH, z1, bays, 1);
      // upper band
      if (upH > 0.5)
        pushQuad(upper[si], x1, gH, z1, x2, gH, z2, x2, h, z2, x1, h, z1, bays, upFloors);
    }

    // roof cap (flat) via fan triangulation of footprint
    const rc = new THREE.Color(STYLES[si].roof).multiplyScalar(0.85 + rng() * 0.2);
    for (let i = 1; i < f.length - 1; i++) {
      for (const p of [f[0], f[i], f[i + 1]]) { roofPos.push(p[0], h, p[1]); roofCol.push(rc.r, rc.g, rc.b); }
    }
    // rooftop water tank on some buildings
    if (h > 6 && rng() < 0.4) {
      const cx = f.reduce((s, p) => s + p[0], 0) / f.length;
      const cz = f.reduce((s, p) => s + p[1], 0) / f.length;
      const s = 1.2 + rng() * 0.8, th = 1.4;
      const tk = rng() < 0.5 ? new THREE.Color('#1c1c22') : new THREE.Color('#2a5a7a');
      addBox(tankPos, tankCol, cx, h, cz, s, th, s, tk);
    }
  }

  // meshes
  const grp = new THREE.Group();
  STYLES.forEach((p, i) => {
    if (upper[i].pos.length) grp.add(toMesh(upper[i],
      new THREE.MeshStandardMaterial({ map: texFloor(p), roughness: 0.88, side: THREE.DoubleSide })));
    if (ground[i].pos.length) grp.add(toMesh(ground[i],
      new THREE.MeshStandardMaterial({ map: texGround(p), roughness: 0.9, side: THREE.DoubleSide })));
  });
  // roofs
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(roofCol, 3));
  rg.computeVertexNormals();
  const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  roof.castShadow = roof.receiveShadow = true; grp.add(roof);
  // tanks
  if (tankPos.length) {
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tankPos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(tankCol, 3));
    tg.computeVertexNormals();
    const tanks = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    tanks.castShadow = true; grp.add(tanks);
  }
  scene.add(grp);
  return grp;
}

function addBox(pos, col, cx, by, cz, w, h, d, color) {
  const x0 = cx - w/2, x1 = cx + w/2, y0 = by, y1 = by + h, z0 = cz - d/2, z1 = cz + d/2;
  const v = [[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
  const faces = [[0,1,2,3],[7,6,5,4],[4,5,1,0],[6,7,3,2],[5,6,2,1],[7,4,0,3]];
  for (const fc of faces) for (const tri of [[0,1,2],[0,2,3]]) for (const i of tri) {
    pos.push(v[fc[i]][0], v[fc[i]][1], v[fc[i]][2]); col.push(color.r, color.g, color.b);
  }
}
function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
