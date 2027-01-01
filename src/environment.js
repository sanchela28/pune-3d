import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- SKY DOME (gradient, day/night uniforms) ----------
export function createSky(scene) {
  const geo = new THREE.SphereGeometry(4000, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color('#163a63') },
      bottom: { value: new THREE.Color('#e0a85c') },
      offset: { value: 180 }, exponent: { value: 0.7 },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float offset; uniform float exponent; varying vec3 vP;
      void main(){ float h = normalize(vP + vec3(0.0, offset, 0.0)).y; float t = pow(max(h,0.0), exponent); gl_FragColor = vec4(mix(bottom, top, t), 1.0);} `,
  });
  const sky = new THREE.Mesh(geo, mat);
  scene.add(sky);
  return mat;
}

// ---------- TREES (instanced, scattered in parks) ----------
function pip(x, z, poly) {
  let inside = false, j = poly.length - 1;
  for (let i = 0; i < poly.length; i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-9) + xi)) inside = !inside;
    j = i;
  }
  return inside;
}
export function createTrees(scene, city) {
  // one tree geometry (trunk + 2 foliage cones) with vertex colors
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.35, 0.5, 3, 6); trunk.translate(0, 1.5, 0);
  paint(trunk, '#5a4326'); parts.push(trunk);
  const f1 = new THREE.ConeGeometry(2.3, 4.5, 7); f1.translate(0, 5, 0); paint(f1, '#2f5a33'); parts.push(f1);
  const f2 = new THREE.ConeGeometry(1.6, 3.2, 7); f2.translate(0, 7.3, 0); paint(f2, '#3a6b40'); parts.push(f2);
  const tree = mergeGeometries(parts, false);

  // sample positions inside park polygons
  const mats = [];
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
  for (const p of city.parks) {
    if (p.pts.length < 3) continue;
    const xs = p.pts.map(a => a[0]), zs = p.pts.map(a => a[1]);
    const minx = Math.min(...xs), maxx = Math.max(...xs), minz = Math.min(...zs), maxz = Math.max(...zs);
    const area = (maxx - minx) * (maxz - minz);
    const tries = Math.min(260, Math.max(8, Math.floor(area / 70)));
    for (let i = 0; i < tries; i++) {
      const x = minx + Math.random() * (maxx - minx), z = minz + Math.random() * (maxz - minz);
      if (!pip(x, z, p.pts)) continue;
      const s = 0.7 + Math.random() * 0.8;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      mats.push(m.clone());
    }
  }
  if (!mats.length) return null;
  const inst = new THREE.InstancedMesh(tree,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), mats.length);
  mats.forEach((mm, i) => inst.setMatrixAt(i, mm));
  inst.castShadow = true; inst.receiveShadow = true;
  scene.add(inst);
  return inst;
}
function paint(g, hex) {
  const c = new THREE.Color(hex); const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i*3]=c.r; arr[i*3+1]=c.g; arr[i*3+2]=c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

// ---------- NIGHT CITY LIGHTS (points on buildings) ----------
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,230,170,1)');
  grd.addColorStop(0.4, 'rgba(255,200,120,0.7)');
  grd.addColorStop(1, 'rgba(255,180,90,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
export function createNightLights(scene, city) {
  const pos = [], col = [];
  const warm = [new THREE.Color('#ffd79a'), new THREE.Color('#ffcf8a'), new THREE.Color('#fff0c0')];
  const isFullCity = !!city.meta.full_city;
  // for full city, sample ~5% of buildings to keep light count reasonable
  const sampleRate = isFullCity ? 0.05 : 0.55;
  for (const b of city.buildings) {
    if (Math.random() > sampleRate) continue;
    let cx, cz, h;
    if (Array.isArray(b) && b.length === 5) {
      cx = b[0]; cz = b[1]; h = b[4];
    } else {
      const f = b.f; cx = f.reduce((s, p) => s + p[0], 0) / f.length;
      cz = f.reduce((s, p) => s + p[1], 0) / f.length; h = b.h;
    }
    const lights = isFullCity ? 1 : 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < lights; i++) {
      pos.push(cx + (Math.random() - 0.5) * 6, 3 + Math.random() * (h - 1), cz + (Math.random() - 0.5) * 6);
      const w = warm[(Math.random() * warm.length) | 0];
      col.push(w.r, w.g, w.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 4.5, map: softDot(), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, opacity: 0.95,
  });
  const pts = new THREE.Points(g, mat);
  pts.visible = false;
  scene.add(pts);
  return pts;
}
