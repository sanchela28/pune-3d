import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- SKY DOME (bright realistic gradient with horizon haze) ----------
export function createSky(scene) {
  const geo = new THREE.SphereGeometry(5000, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color('#4a8ad0') },
      bottom: { value: new THREE.Color('#e8e0d0') },
      offset: { value: 160 }, exponent: { value: 0.5 },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);} `,
    fragmentShader: `
      uniform vec3 top; uniform vec3 bottom; uniform float offset; uniform float exponent;
      varying vec3 vP;
      void main(){
        vec3 n = normalize(vP + vec3(0.0, offset, 0.0));
        float h = n.y;
        float t = pow(max(h, 0.0), exponent);
        vec3 sky = mix(bottom, top, t);
        // horizon haze: bright band near horizon
        float haze = exp(-abs(h) * 8.0) * 0.3;
        sky += vec3(haze * 0.9, haze * 0.85, haze * 0.75);
        // slight warm tint at very low horizon
        float warmth = exp(-abs(h) * 20.0) * 0.12;
        sky += vec3(warmth * 0.8, warmth * 0.4, 0.0);
        gl_FragColor = vec4(sky, 1.0);
      }`,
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
  const isFullCity = !!city.meta.full_city;

  // lush rounded canopy tree (trunk + 3 overlapping spheres for full foliage)
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.3, 0.5, 4, 6); trunk.translate(0, 2, 0);
  paint(trunk, '#5a4326'); parts.push(trunk);
  const c1 = new THREE.SphereGeometry(3.2, 8, 6); c1.translate(0, 6.5, 0); paint(c1, '#2a6a28'); parts.push(c1);
  const c2 = new THREE.SphereGeometry(2.6, 8, 6); c2.translate(1.2, 7.8, 0.8); paint(c2, '#3a7a35'); parts.push(c2);
  const c3 = new THREE.SphereGeometry(2.2, 8, 6); c3.translate(-0.8, 8.2, -0.6); paint(c3, '#2e6e30'); parts.push(c3);
  const tree = mergeGeometries(parts, false);

  // positions: parks + road-side trees
  const mats = [];
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion();

  // park trees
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

  // road-side trees along major roads (skip in full-city for performance)
  if (!isFullCity) {
    const majorTypes = new Set(['trunk', 'primary', 'secondary']);
    for (const r of city.roads) {
      if (!majorTypes.has(r.t) || r.pts.length < 3 || r.w < 8) continue;
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > 25) {
          accDist = 0;
          const ang = Math.atan2(z2 - z1, x2 - x1);
          const side = r.w / 2 + 4;
          const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
          const s = 0.6 + Math.random() * 0.5;
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
          m.compose(new THREE.Vector3(x2 + nx, 0, z2 + nz), q, new THREE.Vector3(s, s, s));
          mats.push(m.clone());
          // opposite side (50% chance)
          if (Math.random() > 0.5) {
            m.compose(new THREE.Vector3(x2 - nx, 0, z2 - nz), q, new THREE.Vector3(s, s, s));
            mats.push(m.clone());
          }
        }
      }
    }
  }

  if (!mats.length) return null;
  const inst = new THREE.InstancedMesh(tree,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), mats.length);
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
