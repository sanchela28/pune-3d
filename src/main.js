import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { buildLandmarks } from './landmarks.js';
import { createMinimap } from './minimap.js';
import { createSky, createTrees, createNightLights } from './environment.js';
import { buildTexturedBuildings } from './buildings.js';
import { createLife } from './life.js';
import { setupNavigation } from './navigation.js';
import { setupWeather } from './weather.js';
import { setupUI, I18N, toast } from './ui.js';
import { setupSound } from './sound.js';
import { createSeasons } from './seasons.js';
import { setupVisitorCounter } from './visitors.js';
import { createGroundTexture } from './ground.js';
import { playIntro } from './intro.js';
// train removed for faster loading

const canvas = document.getElementById('app');
const loader = document.getElementById('loader');
const loadmsg = document.getElementById('loadmsg');
const statsEl = document.getElementById('stats');

// ---------- device ----------
const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || innerWidth < 760;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.3 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.3;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#d0ccc0', 1400, 3600);
const skyMat = createSky(scene);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 6000);
camera.position.set(360, 340, 520);

// label renderer (CSS2D overlay)
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
Object.assign(labelRenderer.domElement.style, {
  position: 'fixed', top: '0', left: '0', pointerEvents: 'none', zIndex: '5',
});
document.body.appendChild(labelRenderer.domElement);

function makeLabel(text, kind) {
  const el = document.createElement('div');
  el.className = 'label label-' + kind;
  el.textContent = text;
  return new CSS2DObject(el);
}

let poiLabels = [], lmkLabels = [], minimap = null, nightLights = null, life = null, nav = null, weather = null, sound = null, seasons = null;
let timeMode = 'day', city_isFullCity = false;
// LOD: detail objects shown/hidden by distance from camera
const detailObjects = []; // { obj, x, z, far }
let _lodFrame = 0;
const clock = new THREE.Clock();

const TIME_PRESETS = {
  day: {
    sunPos: [-400, 700, 250], sun: '#fff4e0', sunI: 2.2,
    hemi: '#e8e0d0', hemiG: '#a09070', hemiI: 1.3, amb: '#c0b8a8', ambI: 0.6,
    skyTop: '#4a8ad0', skyBot: '#e8e0d0', fog: '#d0ccc0', fogN: 1200, fogF: 3200, lights: false,
  },
  evening: {
    sunPos: [-640, 140, 120], sun: '#ff8040', sunI: 1.6,
    hemi: '#daa08a', hemiG: '#4a2c18', hemiI: 0.8, amb: '#7a4a40', ambI: 0.5,
    skyTop: '#2a3060', skyBot: '#ff7040', fog: '#c07050', fogN: 600, fogF: 2600, lights: true,
  },
  night: {
    sunPos: [-300, 420, 260], sun: '#8aa0c8', sunI: 0.3,
    hemi: '#1a2a48', hemiG: '#0a0d14', hemiI: 0.4, amb: '#1a2040', ambI: 0.25,
    skyTop: '#050810', skyBot: '#101828', fog: '#0a1020', fogN: 400, fogF: 2000, lights: true,
  },
};

function resolveMode(mode) {
  if (mode !== 'live') return mode;
  const h = new Date().getHours();
  if (h >= 6 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'evening';
  return 'night';
}

function setTimeMode(mode) {
  timeMode = mode;
  const p = TIME_PRESETS[resolveMode(mode)];
  sun.position.set(...p.sunPos); sun.color.set(p.sun); sun.intensity = p.sunI;
  hemi.color.set(p.hemi); hemi.groundColor.set(p.hemiG); hemi.intensity = p.hemiI;
  amb.color.set(p.amb); amb.intensity = p.ambI;
  skyMat.uniforms.top.value.set(p.skyTop); skyMat.uniforms.bottom.value.set(p.skyBot);
  scene.fog.color.set(p.fog); scene.fog.near = p.fogN; scene.fog.far = p.fogF;
  if (nightLights) nightLights.visible = p.lights;
  if (sound) sound.setTimeOfDay(resolveMode(mode));
  document.querySelectorAll('.timebtn').forEach(x => x.classList.toggle('on', x.dataset.t === mode));
}

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2.06;
controls.minDistance = 40;
controls.maxDistance = 2200;
controls.target.set(0, 0, 0);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#e8e0d0', '#a09070', 1.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe8c0', 1.6);
sun.position.set(-400, 700, 250);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = -900; sc.right = 900; sc.top = 900; sc.bottom = -900;
sc.near = 10; sc.far = 3000;
sun.shadow.bias = -0.0004;
scene.add(sun);
const amb = new THREE.AmbientLight('#c0b8a8', 0.6);
scene.add(amb);

// ---------- helpers ----------
function roadRibbon(pts, width, y) {
  // build a flat ribbon (triangle strip as triangles) along polyline
  const hw = width / 2;
  const positions = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    let dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * hw, nz = (dx / len) * hw;
    const aX = x1 + nx, aZ = z1 + nz, bX = x1 - nx, bZ = z1 - nz;
    const cX = x2 + nx, cZ = z2 + nz, dX = x2 - nx, dZ = z2 - nz;
    positions.push(aX, y, aZ, bX, y, bZ, cX, y, cZ);
    positions.push(bX, y, bZ, dX, y, dZ, cX, y, cZ);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

// edge ribbon: a thin strip offset from the road center by `offset`, width `w`
function roadRibbonEdge(pts, offset, w, y) {
  const hw = w / 2;
  const positions = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    let dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    // offset center line
    const cx1 = x1 + nx * offset, cz1 = z1 + nz * offset;
    const cx2 = x2 + nx * offset, cz2 = z2 + nz * offset;
    const aX = cx1 + nx * hw, aZ = cz1 + nz * hw;
    const bX = cx1 - nx * hw, bZ = cz1 - nz * hw;
    const cX = cx2 + nx * hw, cZ = cz2 + nz * hw;
    const dX = cx2 - nx * hw, dZ = cz2 - nz * hw;
    positions.push(aX, y, aZ, bX, y, bZ, cX, y, cZ);
    positions.push(bX, y, bZ, dX, y, dZ, cX, y, cZ);
  }
  if (!positions.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

// dashed center line along polyline: dashLen on, gapLen off
function roadDashes(pts, width, y, dashLen, gapLen) {
  const hw = width / 2;
  const positions = [];
  let carry = 0; // distance carried from previous segment
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const sdx = x2 - x1, sdz = z2 - z1;
    const segLen = Math.hypot(sdx, sdz);
    if (segLen < 0.5) continue;
    const ux = sdx / segLen, uz = sdz / segLen;
    const nx = -uz * hw, nz = ux * hw;
    let d = carry;
    const cycle = dashLen + gapLen;
    while (d < segLen) {
      const phase = d % cycle;
      if (phase < dashLen) {
        const remain = dashLen - phase;
        const end = Math.min(d + remain, segLen);
        const ax = x1 + ux * d, az = z1 + uz * d;
        const bx = x1 + ux * end, bz = z1 + uz * end;
        positions.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz);
        positions.push(ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz);
        d = end;
      } else {
        d += gapLen - (phase - dashLen);
      }
    }
    carry = (segLen - carry) % cycle;
    if (carry < 0) carry += cycle;
  }
  if (!positions.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function areaShape(pts, y) {
  if (pts.length < 3) return null;
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

// ---------- build city ----------
async function build() {
  loadmsg.textContent = 'loading data…';
  const city = await (await fetch('./city.json')).json();
  const c = city.meta.counts;
  const isFullCity = !!city.meta.full_city;
  city_isFullCity = isFullCity;

  // adjust scene for full-city scale
  if (isFullCity) {
    scene.fog.near = 4000; scene.fog.far = 18000;
    renderer.shadowMap.enabled = false;
    controls.maxDistance = 20000;
    camera.near = 2; camera.far = 30000; camera.updateProjectionMatrix();
    // update TIME_PRESETS fog distances for full city
    for (const k of Object.keys(TIME_PRESETS)) {
      TIME_PRESETS[k].fogN = Math.max(TIME_PRESETS[k].fogN, 3000);
      TIME_PRESETS[k].fogF = Math.max(TIME_PRESETS[k].fogF, 16000);
    }
  }

  // GROUND
  loadmsg.textContent = 'painting terrain…';
  const b = city.meta.bounds;
  const pad = isFullCity ? 2000 : 400;
  const gw = (b.maxx - b.minx) + pad * 2;
  const gd = (b.maxz - b.minz) + pad * 2;
  const cx = (b.maxx + b.minx) / 2, cz = (b.maxz + b.minz) / 2;
  const groundTex = createGroundTexture(city);
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92, color: '#e0dcc8' });
  groundMat.polygonOffset = true;
  groundMat.polygonOffsetFactor = 2;
  groundMat.polygonOffsetUnits = 2;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(cx, -0.2, cz);
  ground.receiveShadow = !isFullCity;
  scene.add(ground);
  // Start at Shivajinagar Railway Station for full city
  const startX = isFullCity ? 146.2 : cx;
  const startZ = isFullCity ? 1402.9 : cz;
  controls.target.set(startX, 0, startZ);
  camera.position.set(startX + (isFullCity ? 300 : 320), isFullCity ? 250 : 360, startZ + (isFullCity ? 300 : 480));

  // BUILDINGS (procedural textured facades — windows, shops, roofs, tanks)
  loadmsg.textContent = 'raising ' + c.buildings + ' buildings…';
  buildTexturedBuildings(scene, city);

  // ROADS — pre-allocated Float32Array (47K roads, ~1.4M vertices)
  loadmsg.textContent = 'laying ' + c.roads + ' roads…';
  const roadMat = new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.92, side: THREE.DoubleSide });
  const majorTypes = new Set(['trunk','primary','secondary','tertiary']);
  {
    const roadY = 0.5;
    let totalSegs = 0;
    for (const r of city.roads) if (r.pts.length >= 2) totalSegs += r.pts.length - 1;
    const arr = new Float32Array(totalSegs * 18);
    let off = 0;
    for (const r of city.roads) {
      if (r.pts.length < 2) continue;
      const hw = r.w / 2;
      for (let j = 0; j < r.pts.length - 1; j++) {
        const x1 = r.pts[j][0], z1 = r.pts[j][1];
        const x2 = r.pts[j+1][0], z2 = r.pts[j+1][1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len) * hw, nz = (dx / len) * hw;
        arr[off++]=x1+nx; arr[off++]=roadY; arr[off++]=z1+nz;
        arr[off++]=x1-nx; arr[off++]=roadY; arr[off++]=z1-nz;
        arr[off++]=x2+nx; arr[off++]=roadY; arr[off++]=z2+nz;
        arr[off++]=x1-nx; arr[off++]=roadY; arr[off++]=z1-nz;
        arr[off++]=x2-nx; arr[off++]=roadY; arr[off++]=z2-nz;
        arr[off++]=x2+nx; arr[off++]=roadY; arr[off++]=z2+nz;
      }
    }
    console.log('Road buffer:', totalSegs, 'segments,', off/3, 'vertices');
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    rg.computeVertexNormals();
    const roadMesh = new THREE.Mesh(rg, roadMat);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
  }

  // ROAD EDGE CURBS — subtle grey border along major roads
  {
    const curbY = 0.55;
    const curbW = 0.15;
    const curbVerts = [];
    const curbRoads = city.roads.filter(r => majorTypes.has(r.t) && r.pts.length >= 2 && r.w >= 6);
    for (const r of curbRoads) {
      const hw = r.w / 2 + 0.1;
      for (let j = 0; j < r.pts.length - 1; j++) {
        const x1 = r.pts[j][0], z1 = r.pts[j][1];
        const x2 = r.pts[j+1][0], z2 = r.pts[j+1][1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        for (const side of [1, -1]) {
          const ex = nx * side * hw, ez = nz * side * hw;
          const cx1 = nx * side * curbW, cz1 = nz * side * curbW;
          curbVerts.push(
            x1+ex, curbY, z1+ez, x1+ex+cx1, curbY, z1+ez+cz1, x2+ex, curbY, z2+ez,
            x1+ex+cx1, curbY, z1+ez+cz1, x2+ex+cx1, curbY, z2+ez+cz1, x2+ex, curbY, z2+ez
          );
        }
      }
    }
    if (curbVerts.length) {
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(curbVerts, 3));
      cg.computeVertexNormals();
      scene.add(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: '#8a8a8a', roughness: 0.7, side: THREE.DoubleSide })));
    }
  }

  // FLYOVERS / OVERPASSES at trunk road intersections
  {
    const flyoverDeckVerts = [];
    const flyoverWallVerts = [];
    const flyoverRampVerts = [];
    const flyoverH = 6;
    const rampLen = 40;
    const trunkRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary') && r.pts.length >= 4 && r.w >= 10
    );
    // spatial grid to find intersections in O(n) instead of O(n²)
    const flyoverSpots = [];
    const gSz = 20;
    const ptGrid = new Map();
    for (const r of trunkRoads) {
      for (let i = 0; i < r.pts.length; i++) {
        const gk = `${Math.round(r.pts[i][0]/gSz)},${Math.round(r.pts[i][1]/gSz)}`;
        if (!ptGrid.has(gk)) ptGrid.set(gk, []);
        ptGrid.get(gk).push({ x: r.pts[i][0], z: r.pts[i][1], road: r, seg: i });
      }
    }
    for (const pts of ptGrid.values()) {
      if (pts.length < 2) continue;
      const roads = new Set(pts.map(p => p.road));
      if (roads.size < 2) continue;
      const ax = pts.reduce((s,p) => s+p.x, 0) / pts.length;
      const az = pts.reduce((s,p) => s+p.z, 0) / pts.length;
      let tooClose = false;
      for (const ex of flyoverSpots) {
        if ((ex.x-ax)**2 + (ex.z-az)**2 < 500*500) { tooClose = true; break; }
      }
      if (!tooClose) {
        flyoverSpots.push({ x: ax, z: az, road: pts[0].road, seg: Math.min(pts[0].seg, pts[0].road.pts.length-2), w: pts[0].road.w });
      }
    }
    const maxFlyovers = isFullCity ? 40 : 10;
    flyoverSpots.splice(maxFlyovers);
    for (const spot of flyoverSpots) {
      const r = spot.road;
      const si = Math.min(spot.seg, r.pts.length - 2);
      const dx = r.pts[si + 1][0] - r.pts[si][0];
      const dz = r.pts[si + 1][1] - r.pts[si][1];
      const len = Math.hypot(dx, dz) || 1;
      const ux = dx / len, uz = dz / len;
      const nx = -uz, nz = ux;
      const hw = r.w / 2 + 1;
      const wallH = 1.2;
      const wallW = 0.3;
      const deckLen = 30;
      // elevated deck
      for (let d = -deckLen; d < deckLen; d += 2) {
        const x1 = spot.x + ux * d, z1 = spot.z + uz * d;
        const x2 = spot.x + ux * (d + 2), z2 = spot.z + uz * (d + 2);
        // deck surface
        flyoverDeckVerts.push(
          x1+nx*hw, flyoverH, z1+nz*hw, x1-nx*hw, flyoverH, z1-nz*hw,
          x2+nx*hw, flyoverH, z2+nz*hw, x1-nx*hw, flyoverH, z1-nz*hw,
          x2-nx*hw, flyoverH, z2-nz*hw, x2+nx*hw, flyoverH, z2+nz*hw
        );
        // underside
        flyoverDeckVerts.push(
          x1+nx*hw, flyoverH-0.3, z1+nz*hw, x2+nx*hw, flyoverH-0.3, z2+nz*hw,
          x1-nx*hw, flyoverH-0.3, z1-nz*hw, x1-nx*hw, flyoverH-0.3, z1-nz*hw,
          x2+nx*hw, flyoverH-0.3, z2+nz*hw, x2-nx*hw, flyoverH-0.3, z2-nz*hw
        );
        // side walls (yellow-black barriers) — left and right
        for (const side of [1, -1]) {
          const wx = nx * side * hw, wz = nz * side * hw;
          const owx = nx * side * (hw + wallW), owz = nz * side * (hw + wallW);
          // outer face
          flyoverWallVerts.push(
            x1+wx, flyoverH, z1+wz, x1+wx, flyoverH+wallH, z1+wz,
            x2+wx, flyoverH, z2+wz, x2+wx, flyoverH, z2+wz,
            x1+wx, flyoverH+wallH, z1+wz, x2+wx, flyoverH+wallH, z2+wz
          );
          // top face
          flyoverWallVerts.push(
            x1+wx, flyoverH+wallH, z1+wz, x1+owx, flyoverH+wallH, z1+owz,
            x2+wx, flyoverH+wallH, z2+wz, x2+wx, flyoverH+wallH, z2+wz,
            x1+owx, flyoverH+wallH, z1+owz, x2+owx, flyoverH+wallH, z2+owz
          );
        }
      }
      // ramps (up and down)
      for (const dir of [-1, 1]) {
        for (let d = 0; d < rampLen; d += 2) {
          const rd = deckLen + d;
          const h1 = flyoverH * (1 - d / rampLen);
          const h2 = flyoverH * (1 - (d + 2) / rampLen);
          const x1 = spot.x + ux * dir * rd, z1 = spot.z + uz * dir * rd;
          const x2 = spot.x + ux * dir * (rd + 2), z2 = spot.z + uz * dir * (rd + 2);
          flyoverRampVerts.push(
            x1+nx*hw, h1, z1+nz*hw, x1-nx*hw, h1, z1-nz*hw,
            x2+nx*hw, h2, z2+nz*hw, x1-nx*hw, h1, z1-nz*hw,
            x2-nx*hw, h2, z2-nz*hw, x2+nx*hw, h2, z2+nz*hw
          );
          // ramp side walls
          for (const side of [1, -1]) {
            const wx = nx * side * hw, wz = nz * side * hw;
            flyoverWallVerts.push(
              x1+wx, h1, z1+wz, x1+wx, h1+wallH, z1+wz,
              x2+wx, h2, z2+wz, x2+wx, h2, z2+wz,
              x1+wx, h1+wallH, z1+wz, x2+wx, h2+wallH, z2+wz
            );
          }
        }
      }
    }
    // deck + ramp surfaces
    if (flyoverDeckVerts.length || flyoverRampVerts.length) {
      const allDeck = flyoverDeckVerts.concat(flyoverRampVerts);
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.Float32BufferAttribute(allDeck, 3));
      dg.computeVertexNormals();
      scene.add(new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.9, side: THREE.DoubleSide })));
    }
    // yellow-black side walls
    if (flyoverWallVerts.length) {
      const wCan = document.createElement('canvas'); wCan.width = 32; wCan.height = 64;
      const wCtx = wCan.getContext('2d');
      for (let s = 0; s < 8; s++) {
        wCtx.fillStyle = s % 2 === 0 ? '#1a1a1a' : '#e8b020';
        wCtx.fillRect(0, s * 8, 32, 8);
      }
      const wallTex = new THREE.CanvasTexture(wCan);
      wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
      wallTex.repeat.set(1, 1);
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(flyoverWallVerts, 3));
      wg.computeVertexNormals();
      scene.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.5, side: THREE.DoubleSide })));
    }
    // support pillars as InstancedMesh
    const pillarPositions = [];
    for (const spot of flyoverSpots) {
      const r = spot.road;
      const si = Math.min(spot.seg, r.pts.length - 2);
      const dx2 = r.pts[si+1][0] - r.pts[si][0], dz2 = r.pts[si+1][1] - r.pts[si][1];
      const len2 = Math.hypot(dx2, dz2) || 1;
      const ux2 = dx2/len2, uz2 = dz2/len2;
      for (let d = -30; d <= 30; d += 15) {
        pillarPositions.push({ x: spot.x + ux2*d, z: spot.z + uz2*d });
      }
    }
    if (pillarPositions.length) {
      const pillarGeo = new THREE.BoxGeometry(1.2, flyoverH, 1.2);
      const pillarMat = new THREE.MeshStandardMaterial({ color: '#8a8680', roughness: 0.8 });
      const pillarMesh = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPositions.length);
      const _pm = new THREE.Matrix4();
      pillarPositions.forEach((p, i) => { _pm.setPosition(p.x, flyoverH/2, p.z); pillarMesh.setMatrixAt(i, _pm); });
      pillarMesh.instanceMatrix.needsUpdate = true;
      scene.add(pillarMesh);
    }
    console.log('Flyovers:', flyoverSpots.length, 'pillars:', pillarPositions.length);
  }

  // LANE MARKINGS — white dashed edge lines + yellow center divider (like Bareilly)
  {
    const markY = 0.55;
    const markPos = []; // white dashed edge lines
    const divPos = [];  // yellow solid center line
    const markRoads = city.roads.filter(r => majorTypes.has(r.t) && r.pts.length >= 2 && r.w >= 8);
    for (const r of markRoads) {
      const hw = r.w / 2;
      const dashLen = 4, gapLen = 3, lineW = 0.2;
      const lhw = lineW / 2;
      // yellow center divider (solid line)
      for (let j = 0; j < r.pts.length - 1; j++) {
        const x1 = r.pts[j][0], z1 = r.pts[j][1];
        const x2 = r.pts[j+1][0], z2 = r.pts[j+1][1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len) * lhw, nz = (dx / len) * lhw;
        divPos.push(
          x1+nx, markY, z1+nz, x1-nx, markY, z1-nz, x2+nx, markY, z2+nz,
          x1-nx, markY, z1-nz, x2-nx, markY, z2-nz, x2+nx, markY, z2+nz
        );
      }
      // white dashed edge lines (both sides)
      for (const side of [1, -1]) {
        const edgeOff = side * (hw - 0.4);
        let carry = 0;
        for (let j = 0; j < r.pts.length - 1; j++) {
          const x1 = r.pts[j][0], z1 = r.pts[j][1];
          const x2 = r.pts[j+1][0], z2 = r.pts[j+1][1];
          const sdx = x2 - x1, sdz = z2 - z1;
          const segLen = Math.hypot(sdx, sdz);
          if (segLen < 0.5) continue;
          const ux = sdx / segLen, uz = sdz / segLen;
          const enx = -uz * edgeOff, enz = ux * edgeOff;
          const lnx = -uz * lhw, lnz = ux * lhw;
          let d = carry;
          const cycle = dashLen + gapLen;
          while (d < segLen) {
            const phase = d % cycle;
            if (phase < dashLen) {
              const remain = dashLen - phase;
              const end = Math.min(d + remain, segLen);
              const ax = x1 + ux * d + enx, az = z1 + uz * d + enz;
              const bx = x1 + ux * end + enx, bz = z1 + uz * end + enz;
              markPos.push(
                ax+lnx, markY, az+lnz, ax-lnx, markY, az-lnz, bx+lnx, markY, bz+lnz,
                ax-lnx, markY, az-lnz, bx-lnx, markY, bz-lnz, bx+lnx, markY, bz+lnz
              );
              d = end;
            } else {
              d += gapLen - (phase - dashLen);
            }
          }
          carry = (segLen - carry) % cycle;
          if (carry < 0) carry += cycle;
        }
      }
    }
    // White dashed edge lines
    if (markPos.length) {
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(markPos, 3));
      mg.computeVertexNormals();
      scene.add(new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })));
    }
    // Yellow center divider
    if (divPos.length) {
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.Float32BufferAttribute(divPos, 3));
      dg.computeVertexNormals();
      scene.add(new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: '#e8c020', side: THREE.DoubleSide })));
    }
    console.log('Lane marks:', markPos.length / 3, 'verts, dividers:', divPos.length / 3, 'verts');
  }

  // POWER POLES along major roads
  {
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 8, 6);
    const crossGeo = new THREE.BoxGeometry(0.08, 0.08, 4.5);
    const poleParts = [];
    const poleBase = poleGeo.clone(); poleParts.push(poleBase);
    const cross1 = crossGeo.clone(); cross1.translate(0, 3.6, 0); poleParts.push(cross1);
    const cross2 = crossGeo.clone(); cross2.translate(0, 3.2, 0); cross2.scale(1, 1, 0.7); poleParts.push(cross2);
    const poleMerged = mergeGeometries(poleParts, false);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#5a5048', roughness: 0.9 });

    const polePositions = [];
    const poleRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary') && r.pts.length >= 3 && r.w >= 8
    );
    for (const r of poleRoads) {
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 120 : 40)) { // pole spacing
          accDist = 0;
          const ang = Math.atan2(z2 - z1, x2 - x1);
          const side = r.w / 2 + 1.2;
          const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
          polePositions.push({ x: x2 + nx, z: z2 + nz, ang });
        }
      }
    }
    if (polePositions.length) {
      const poleMesh = new THREE.InstancedMesh(poleMerged, poleMat, polePositions.length);
      poleMesh.castShadow = true;
      const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _ps = new THREE.Vector3(1,1,1);
      polePositions.forEach((pp, i) => {
        _pq.setFromAxisAngle(new THREE.Vector3(0,1,0), -pp.ang);
        _pm.compose(new THREE.Vector3(pp.x, 4.5, pp.z), _pq, _ps);
        poleMesh.setMatrixAt(i, _pm);
      });
      poleMesh.instanceMatrix.needsUpdate = true;
      scene.add(poleMesh);
    }
  }

  // BLACK-YELLOW ROAD BARRIERS (bollards) along trunk/primary dividers
  {
    const barrierH = 0.9, barrierR = 0.12;
    const barrierGeo = new THREE.CylinderGeometry(barrierR, barrierR + 0.02, barrierH, 8);
    // stripe texture: alternating black-yellow bands
    const bCan = document.createElement('canvas'); bCan.width = 16; bCan.height = 64;
    const bCtx = bCan.getContext('2d');
    const stripeH = 8;
    for (let s = 0; s < 8; s++) {
      bCtx.fillStyle = s % 2 === 0 ? '#1a1a1a' : '#f0c020';
      bCtx.fillRect(0, s * stripeH, 16, stripeH);
    }
    const barrierTex = new THREE.CanvasTexture(bCan);
    barrierTex.wrapS = barrierTex.wrapT = THREE.RepeatWrapping;
    const barrierMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.5 });
    // reflective top cap
    const capGeo = new THREE.CylinderGeometry(barrierR + 0.03, barrierR, 0.06, 8);
    const capMat = new THREE.MeshStandardMaterial({ color: '#f02020', roughness: 0.3, metalness: 0.4 });

    const barrierPositions = [];
    const barrierRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary') && r.pts.length >= 3 && r.w >= 10
    );
    for (const r of barrierRoads) {
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 40 : 12)) {
          accDist = 0;
          barrierPositions.push({ x: x2, z: z2 });
        }
      }
    }
    if (barrierPositions.length) {
      const bMerged = mergeGeometries([barrierGeo, (() => { const c = capGeo.clone(); c.translate(0, barrierH / 2 + 0.03, 0); return c; })()], false);
      const barrierMesh = new THREE.InstancedMesh(bMerged, barrierMat, barrierPositions.length);
      barrierMesh.castShadow = true;
      const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(1,1,1);
      barrierPositions.forEach((bp, i) => {
        _bm.compose(new THREE.Vector3(bp.x, barrierH / 2 + 0.5, bp.z), _bq, _bs);
        barrierMesh.setMatrixAt(i, _bm);
      });
      barrierMesh.instanceMatrix.needsUpdate = true;
      scene.add(barrierMesh);
    }
  }

  // STREET LIGHTS (silver poles with lamp heads, like Bareilly)
  {
    const slParts = [];
    const slPole = new THREE.CylinderGeometry(0.08, 0.12, 7, 6);
    slPole.translate(0, 3.5, 0); slParts.push(slPole);
    const slArm = new THREE.CylinderGeometry(0.05, 0.05, 2.5, 4);
    slArm.rotateZ(Math.PI / 2); slArm.translate(1.2, 7.2, 0); slParts.push(slArm);
    const slHead = new THREE.CylinderGeometry(0.5, 0.3, 0.25, 8);
    slHead.translate(2.2, 7.3, 0); slParts.push(slHead);
    const slLamp = new THREE.SphereGeometry(0.2, 6, 4);
    slLamp.translate(2.2, 7.1, 0); slParts.push(slLamp);
    const slMerged = mergeGeometries(slParts, false);
    const slMat = new THREE.MeshStandardMaterial({ color: '#b0b0b0', roughness: 0.4, metalness: 0.5 });

    const slPositions = [];
    const slRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary' || r.t === 'tertiary') && r.pts.length >= 3 && r.w >= 6
    );
    for (const r of slRoads) {
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 100 : 35)) {
          accDist = 0;
          const ang = Math.atan2(z2 - z1, x2 - x1);
          const side = r.w / 2 + 1.5;
          const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
          slPositions.push({ x: x2 + nx, z: z2 + nz, ang });
        }
      }
    }
    if (slPositions.length) {
      const slMesh = new THREE.InstancedMesh(slMerged, slMat, slPositions.length);
      slMesh.castShadow = true;
      const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(1, 1, 1);
      slPositions.forEach((sp, i) => {
        _sq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -sp.ang + Math.PI);
        _sm.compose(new THREE.Vector3(sp.x, 0.5, sp.z), _sq, _ss);
        slMesh.setMatrixAt(i, _sm);
      });
      slMesh.instanceMatrix.needsUpdate = true;
      scene.add(slMesh);
    }

    // OVERHEAD WIRES between consecutive street light poles along each road
    const wireMat = new THREE.LineBasicMaterial({ color: '#2a2a2a' });
    const wireH = 7.5;
    const sagAmount = 0.6;
    for (const r of slRoads) {
      let accDist = 0;
      const roadPoles = [];
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 100 : 35)) {
          accDist = 0;
          const ang = Math.atan2(z2 - z1, x2 - x1);
          const side = r.w / 2 + 1.5;
          const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
          roadPoles.push({ x: x2 + nx, z: z2 + nz });
        }
      }
      for (let i = 0; i < roadPoles.length - 1; i++) {
        const a = roadPoles[i], b = roadPoles[i + 1];
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        if (dist > 80) continue;
        const pts = [];
        const segs = 6;
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          const sag = -sagAmount * Math.sin(t * Math.PI);
          pts.push(new THREE.Vector3(x, wireH + sag, z));
        }
        const wireGeo = new THREE.BufferGeometry().setFromPoints(pts);
        scene.add(new THREE.Line(wireGeo, wireMat));
      }
    }
  }

  // FLYOVERS at major road intersections
  {
    function segIntersect(ax1,az1,ax2,az2,bx1,bz1,bx2,bz2) {
      const d = (bx2-bx1)*(az2-az1) - (bz2-bz1)*(ax2-ax1);
      if (Math.abs(d) < 0.001) return null;
      const t = ((bx1-ax1)*(az2-az1) - (bz1-az1)*(ax2-ax1)) / d;
      const u = ((bx1-ax1)*(bz2-bz1) - (bz1-az1)*(bx2-bx1)) / d;
      if (t < 0 || t > 1 || u < 0 || u > 1) return null;
      return { x: ax1 + u * (ax2 - ax1), z: az1 + u * (az2 - az1), ai: 0, bi: 0 };
    }

    const majorRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary') && r.pts.length >= 3 && r.w >= 10
    );
    const flyoverH = 7;
    const rampLen = 60;
    const flyGeos = [];
    const pillarGeos = [];
    const barrierGeos = [];
    const seen = new Set();
    const flyMat = new THREE.MeshStandardMaterial({ color: '#606060', roughness: 0.7 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#888880', roughness: 0.8 });
    const flyBarrierMat = new THREE.MeshStandardMaterial({ color: '#909090', roughness: 0.6 });
    const pillarGeo = new THREE.CylinderGeometry(0.5, 0.6, flyoverH, 8);

    for (let i = 0; i < majorRoads.length; i++) {
      const ra = majorRoads[i];
      for (let j = i + 1; j < majorRoads.length; j++) {
        const rb = majorRoads[j];
        for (let ai = 0; ai < ra.pts.length - 1; ai++) {
          for (let bi = 0; bi < rb.pts.length - 1; bi++) {
            const hit = segIntersect(
              ra.pts[ai][0], ra.pts[ai][1], ra.pts[ai + 1][0], ra.pts[ai + 1][1],
              rb.pts[bi][0], rb.pts[bi][1], rb.pts[bi + 1][0], rb.pts[bi + 1][1]
            );
            if (!hit) continue;
            const key = Math.round(hit.x / 80) + '_' + Math.round(hit.z / 80);
            if (seen.has(key)) continue;
            seen.add(key);

            // the wider road goes on top
            const over = ra.w >= rb.w ? ra : rb;
            const overSeg = ra.w >= rb.w ? ai : bi;
            const ow = over.w;

            // build elevated section: collect points within rampLen of intersection
            const elevPts = [];
            for (let k = 0; k < over.pts.length; k++) {
              const dx = over.pts[k][0] - hit.x, dz = over.pts[k][1] - hit.z;
              const dist = Math.hypot(dx, dz);
              if (dist < rampLen + 20) {
                const t = Math.min(1, dist / rampLen);
                const h = flyoverH * (1 - t * t);
                elevPts.push([over.pts[k][0], over.pts[k][1], h]);
              }
            }
            if (elevPts.length < 2) continue;
            elevPts.sort((a, b) => {
              const da = Math.hypot(a[0] - over.pts[0][0], a[1] - over.pts[0][1]);
              const db = Math.hypot(b[0] - over.pts[0][0], b[1] - over.pts[0][1]);
              return da - db;
            });

            // elevated road deck
            for (let k = 0; k < elevPts.length - 1; k++) {
              const [x1, z1, h1] = elevPts[k], [x2, z2, h2] = elevPts[k + 1];
              const dx = x2 - x1, dz = z2 - z1;
              const len = Math.hypot(dx, dz) || 1;
              const nx = (-dz / len) * ow / 2, nz = (dx / len) * ow / 2;
              const positions = [
                x1 + nx, h1 + 0.18, z1 + nz, x1 - nx, h1 + 0.18, z1 - nz,
                x2 + nx, h2 + 0.18, z2 + nz, x1 - nx, h1 + 0.18, z1 - nz,
                x2 - nx, h2 + 0.18, z2 - nz, x2 + nx, h2 + 0.18, z2 + nz,
              ];
              const g = new THREE.BufferGeometry();
              g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
              g.computeVertexNormals();
              flyGeos.push(g);

              // side barriers
              const bh = 1.0;
              for (const side of [1, -1]) {
                const snx = nx * side, snz = nz * side;
                const bp = [
                  x1 + snx, h1 + 0.18, z1 + snz,
                  x1 + snx, h1 + 0.18 + bh, z1 + snz,
                  x2 + snx, h2 + 0.18, z2 + snz,
                  x1 + snx, h1 + 0.18 + bh, z1 + snz,
                  x2 + snx, h2 + 0.18 + bh, z2 + snz,
                  x2 + snx, h2 + 0.18, z2 + snz,
                ];
                const bg = new THREE.BufferGeometry();
                bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
                bg.computeVertexNormals();
                barrierGeos.push(bg);
              }
            }

            // support pillars
            const pillarSpacing = 15;
            for (let k = 0; k < elevPts.length; k++) {
              const [px, pz, ph] = elevPts[k];
              if (ph < 2) continue;
              if (k > 0) {
                const prev = elevPts[k - 1];
                const d = Math.hypot(px - prev[0], pz - prev[1]);
                if (d < pillarSpacing) continue;
              }
              const pg = pillarGeo.clone();
              pg.translate(px, ph / 2, pz);
              pg.scale(1, ph / flyoverH, 1);
              pillarGeos.push(pg);
            }
          }
        }
      }
    }

    if (flyGeos.length) {
      const fm = mergeGeometries(flyGeos, false);
      const mesh = new THREE.Mesh(fm, flyMat);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    if (barrierGeos.length) {
      const bm = mergeGeometries(barrierGeos, false);
      scene.add(new THREE.Mesh(bm, flyBarrierMat));
    }
    if (pillarGeos.length) {
      const pm = mergeGeometries(pillarGeos, false);
      const mesh = new THREE.Mesh(pm, pillarMat);
      mesh.castShadow = true;
      scene.add(mesh);
    }
    console.log('Flyovers:', seen.size, 'intersections,', flyGeos.length, 'deck segments');
  }

  // RAILS removed for faster loading
  // RUNWAYS (airport)
  if (city.runways && city.runways.length) {
    const rwGeos = city.runways.map(r => roadRibbon(r.pts, r.w, 0.6)).filter(Boolean);
    if (rwGeos.length) {
      const rm = mergeGeometries(rwGeos, false);
      scene.add(new THREE.Mesh(rm, new THREE.MeshStandardMaterial({ color: '#4a4e56', roughness: 0.7 })));
    }
  }
  // WATER
  const waterGeos = city.water.map(w => areaShape(w.pts, 0.3)).filter(Boolean);
  if (waterGeos.length) {
    const wm = mergeGeometries(waterGeos, false);
    scene.add(new THREE.Mesh(wm, new THREE.MeshStandardMaterial({ color: '#6a9a7a', roughness: 0.6, metalness: 0.1, opacity: 0.55, transparent: true })));
  }
  // PARKS
  const parkGeos = city.parks.map(p => areaShape(p.pts, 0.2)).filter(Boolean);
  if (parkGeos.length) {
    const pm = mergeGeometries(parkGeos, false);
    scene.add(new THREE.Mesh(pm, new THREE.MeshStandardMaterial({ color: '#4a8a3a', roughness: 0.9 })));
  }

  // Add famous Pune places missing from data
  const extraPlaces = [
    { n: 'Chandani Chowk', x: -6807, z: 3729, k: 'area' },
    { n: 'Hinjewadi IT Park', x: -11820, z: -5143, k: 'area' },
    { n: 'Magarpatta City', x: 8042, z: 3061, k: 'area' },
    { n: 'Aga Khan Palace', x: 5446, z: -835, k: 'area' },
    { n: 'University Circle', x: -770, z: 1725, k: 'area' },
    { n: 'Deccan Gymkhana', x: -950, z: 3117, k: 'area' },
    { n: 'Swargate', x: 1456, z: 4898, k: 'area' },
    { n: 'Katraj', x: 1161, z: 9685, k: 'area' },
    { n: 'Hadapsar', x: 8897, z: 4197, k: 'area' },
    { n: 'Baner', x: -6501, z: -1892, k: 'area' },
    { n: 'Aundh', x: -4116, z: -1892, k: 'area' },
    { n: 'Viman Nagar', x: 6754, z: -2560, k: 'area' },
    { n: 'Koregaon Park', x: 4485, z: 924, k: 'area' },
    { n: 'Camp (Pune)', x: 2818, z: 3507, k: 'area' },
    { n: 'Yerawada', x: 3905, z: -1225, k: 'area' },
    { n: 'Karve Nagar', x: -3166, z: 5455, k: 'area' },
    { n: 'Warje', x: -4749, z: 6457, k: 'area' },
    { n: 'Bavdhan', x: -8338, z: 4008, k: 'area' },
    { n: 'Pashan', x: -5382, z: 1002, k: 'area' },
    { n: 'Wakad', x: -9287, z: -6011, k: 'area' },
    { n: 'Pimpri', x: -5488, z: -8683, k: 'area' },
    { n: 'Chinchwad', x: -6860, z: -10019, k: 'area' },
    { n: 'Kothrud', x: -4538, z: 4230, k: 'area' },
    { n: 'Shivajinagar', x: -317, z: 1558, k: 'area' },
    { n: 'Model Colony', x: -1055, z: 2560, k: 'area' },
    { n: 'Law College Road', x: -1266, z: 3562, k: 'area' },
    { n: 'FC Road', x: -950, z: 2115, k: 'area' },
    { n: 'JM Road', x: -422, z: 2560, k: 'area' },
    { n: 'MG Road', x: 2111, z: 3340, k: 'area' },
    { n: 'Pune Station Area', x: 2533, z: 1837, k: 'area' },
  ];
  city.pois.push(...extraPlaces);

  // POI labels — all POIs with name labels at building height
  const filteredPois = city.pois.filter(p => p.n && p.n.length > 2);
  const poiGeo = new THREE.SphereGeometry(0.7, 6, 6);
  const poiMat = new THREE.MeshBasicMaterial({ color: '#ffb24d' });
  const poiDots = new THREE.InstancedMesh(poiGeo, poiMat, filteredPois.length);
  const _m = new THREE.Matrix4();
  // emoji by POI kind
  const poiIcon = { hospital: '🏥', hotel: '🏨', school: '🏫', college: '🎓', university: '🎓',
    station: '📍', place_of_worship: '🛕', monument: '🏛️', artwork: '🎨', hostel: '🏠',
    apartment: '🏢', city_gate: '🚪', aerodrome: '✈️' };
  filteredPois.forEach((p, i) => {
    _m.setPosition(p.x, 5, p.z);
    poiDots.setMatrixAt(i, _m);
    const icon = poiIcon[p.k] || '📍';
    const lab = makeLabel(icon + ' ' + p.n, 'poi');
    lab.position.set(p.x, 7, p.z);
    scene.add(lab);
    poiLabels.push(lab);
  });
  scene.add(poiDots);

  // LANDMARKS (hand-modeled) + their labels
  loadmsg.textContent = 'building landmarks…';
  lmkLabels = buildLandmarks(scene, city, makeLabel);

  // PUNE RAILWAY STATION (Pune Junction) — iconic building at [2576.7, 1794.8]
  {
    const stX = 2576.7, stZ = 1794.8;
    const stGroup = new THREE.Group();
    const stoneM = new THREE.MeshStandardMaterial({ color: '#c4a882', roughness: 0.8 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#6a3028', roughness: 0.7 });
    const glassM = new THREE.MeshStandardMaterial({ color: '#2a4a6a', roughness: 0.1, metalness: 0.6, opacity: 0.7, transparent: true });
    const darkM = new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.5 });
    // main building
    const mainBldg = new THREE.Mesh(new THREE.BoxGeometry(50, 12, 20), stoneM);
    mainBldg.position.set(0, 6, 0); mainBldg.castShadow = true; stGroup.add(mainBldg);
    // upper floor / arched section
    const upper = new THREE.Mesh(new THREE.BoxGeometry(40, 5, 18), stoneM);
    upper.position.set(0, 14.5, 0); stGroup.add(upper);
    // central tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 10), stoneM);
    tower.position.set(0, 20, 0); stGroup.add(tower);
    // tower roof (pyramid)
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(7, 6, 4), roofM);
    tRoof.position.set(0, 27, 0); tRoof.rotation.y = Math.PI / 4; stGroup.add(tRoof);
    // side wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(15, 10, 16), stoneM);
      wing.position.set(side * 30, 5, 0); wing.castShadow = true; stGroup.add(wing);
      const wRoof = new THREE.Mesh(new THREE.ConeGeometry(5, 4, 4), roofM);
      wRoof.position.set(side * 30, 14, 0); wRoof.rotation.y = Math.PI / 4; stGroup.add(wRoof);
    }
    // entrance canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 8), roofM);
    canopy.position.set(0, 10, 14); stGroup.add(canopy);
    // canopy pillars
    for (let px = -12; px <= 12; px += 6) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 10, 8), stoneM);
      pillar.position.set(px, 5, 14); stGroup.add(pillar);
    }
    // windows on front
    for (let wx = -20; wx <= 20; wx += 5) {
      for (let wy = 3; wy <= 9; wy += 4) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.3), glassM);
        win.position.set(wx, wy, 10.1); stGroup.add(win);
      }
    }
    // clock face on tower
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.3, 24), new THREE.MeshBasicMaterial({ color: '#f0e8d0' }));
    clock.rotation.x = Math.PI / 2; clock.position.set(0, 21, 5.2); stGroup.add(clock);
    // platforms (long covered sheds behind main building)
    for (let pi = 0; pi < 4; pi++) {
      const platform = new THREE.Mesh(new THREE.BoxGeometry(80, 0.5, 6), darkM);
      platform.position.set(0, 0.3, -18 - pi * 12); stGroup.add(platform);
      // platform roof
      const pRoof = new THREE.Mesh(new THREE.BoxGeometry(70, 0.3, 5.5), roofM);
      pRoof.position.set(0, 6, -18 - pi * 12); stGroup.add(pRoof);
      // roof support pillars
      for (let rpx = -30; rpx <= 30; rpx += 10) {
        const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5.7, 6), darkM);
        rp.position.set(rpx, 3.15, -18 - pi * 12); stGroup.add(rp);
      }
    }
    // station label
    const stLabel = makeLabel('🚂 Pune Junction Railway Station', 'landmark');
    stLabel.position.set(stX, 35, stZ);
    scene.add(stLabel);
    lmkLabels.push(stLabel);
    stGroup.position.set(stX, 0.5, stZ);
    scene.add(stGroup);
    detailObjects.push({ obj: stGroup, x: stX, z: stZ, far: 1500 });
  }

  // ROAD SIGN BOARDS (highway-style green boards with area names)
  {
    const signPole = new THREE.CylinderGeometry(0.12, 0.12, 6, 6);
    signPole.translate(0, 3, 0);
    const signBoard = new THREE.BoxGeometry(5, 1.8, 0.15);
    signBoard.translate(0, 6.4, 0);
    const signBorder = new THREE.BoxGeometry(5.3, 2.1, 0.1);
    signBorder.translate(0, 6.4, 0);
    const signMergedGreen = mergeGeometries([signPole, signBoard], false);
    const signMatGreen = new THREE.MeshStandardMaterial({ color: '#0a6030', roughness: 0.5 });
    const signMatPole = new THREE.MeshStandardMaterial({ color: '#707070', roughness: 0.7 });
    const signPositions = [];
    const areaPlaces = extraPlaces.slice();
    const signRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary') && r.pts.length >= 3 && r.w >= 8
    );
    for (const area of areaPlaces) {
      let bestD = Infinity, bestRoad = null, bestSeg = 0;
      for (const r of signRoads) {
        for (let j = 0; j < r.pts.length - 1; j++) {
          const mx = (r.pts[j][0] + r.pts[j+1][0]) / 2;
          const mz = (r.pts[j][1] + r.pts[j+1][1]) / 2;
          const d = (mx - area.x) ** 2 + (mz - area.z) ** 2;
          if (d < bestD) { bestD = d; bestRoad = r; bestSeg = j; }
        }
      }
      if (bestRoad && bestD < 3000 * 3000) {
        const [x1, z1] = bestRoad.pts[bestSeg];
        const [x2, z2] = bestRoad.pts[bestSeg + 1];
        const ang = Math.atan2(z2 - z1, x2 - x1);
        const side = bestRoad.w / 2 + 3;
        const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
        const dist = Math.sqrt(bestD) / 100;
        signPositions.push({ x: (x1+x2)/2 + nx, z: (z1+z2)/2 + nz, ang, name: area.n, km: dist.toFixed(1) });
      }
    }
    if (signPositions.length) {
      const signMesh = new THREE.InstancedMesh(signMergedGreen, signMatGreen, signPositions.length);
      const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(1,1,1);
      signPositions.forEach((sp, i) => {
        _sq.setFromAxisAngle(new THREE.Vector3(0,1,0), -sp.ang);
        _sm.compose(new THREE.Vector3(sp.x, 0.5, sp.z), _sq, _ss);
        signMesh.setMatrixAt(i, _sm);
        const el = document.createElement('div');
        el.className = 'label label-sign';
        el.innerHTML = `<span class="sign-arrow">➜</span>${sp.name}<span class="sign-km">${sp.km} km</span>`;
        const signLabel = new CSS2DObject(el);
        signLabel.position.set(sp.x, 7.8, sp.z);
        scene.add(signLabel);
        poiLabels.push(signLabel);
      });
      signMesh.instanceMatrix.needsUpdate = true;
      scene.add(signMesh);
    }
    console.log('Road signs:', signPositions.length);
  }

  // TRAFFIC SIGNALS at road intersections
  {
    // find intersection points: where two major roads cross within ~8 units
    const sigRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary') && r.pts.length >= 2 && r.w >= 6
    );
    const intersections = [];
    const gridSize = 30;
    const grid = new Map();
    for (const r of sigRoads) {
      for (const [px, pz] of r.pts) {
        const gk = `${Math.round(px / gridSize)},${Math.round(pz / gridSize)}`;
        if (!grid.has(gk)) grid.set(gk, []);
        grid.get(gk).push({ x: px, z: pz, road: r });
      }
    }
    for (const pts of grid.values()) {
      if (pts.length < 2) continue;
      const roads = new Set(pts.map(p => p.road));
      if (roads.size >= 2) {
        const ax = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const az = pts.reduce((s, p) => s + p.z, 0) / pts.length;
        let tooClose = false;
        for (const ex of intersections) {
          if ((ex.x - ax) ** 2 + (ex.z - az) ** 2 < 200 * 200) { tooClose = true; break; }
        }
        if (!tooClose) intersections.push({ x: ax, z: az });
      }
    }
    // build traffic signal model: pole + 3 lights (red/yellow/green)
    const sigPoleGeo = new THREE.CylinderGeometry(0.08, 0.08, 5.5, 6);
    sigPoleGeo.translate(0, 2.75, 0);
    const sigBoxGeo = new THREE.BoxGeometry(0.5, 1.5, 0.5);
    sigBoxGeo.translate(0, 5.8, 0);
    const sigMerged = mergeGeometries([sigPoleGeo, sigBoxGeo], false);
    const sigMat = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.4, metalness: 0.5 });
    // lights
    const lightGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const redMat = new THREE.MeshBasicMaterial({ color: '#ff2020' });
    const yellowMat = new THREE.MeshBasicMaterial({ color: '#ffcc00' });
    const greenMat = new THREE.MeshBasicMaterial({ color: '#20dd40' });

    const maxSignals = isFullCity ? 500 : 150;
    const usedIntersections = intersections.slice(0, maxSignals);
    if (usedIntersections.length) {
      const sigMesh = new THREE.InstancedMesh(sigMerged, sigMat, usedIntersections.length);
      const _sm2 = new THREE.Matrix4();
      usedIntersections.forEach((pt, i) => {
        _sm2.setPosition(pt.x, 0.5, pt.z);
        sigMesh.setMatrixAt(i, _sm2);
      });
      sigMesh.instanceMatrix.needsUpdate = true;
      scene.add(sigMesh);
      // add colored light spheres
      const redMesh = new THREE.InstancedMesh(lightGeo, redMat, usedIntersections.length);
      const yelMesh = new THREE.InstancedMesh(lightGeo, yellowMat, usedIntersections.length);
      const grnMesh = new THREE.InstancedMesh(lightGeo, greenMat, usedIntersections.length);
      usedIntersections.forEach((pt, i) => {
        _sm2.setPosition(pt.x + 0.3, 6.7, pt.z); redMesh.setMatrixAt(i, _sm2);
        _sm2.setPosition(pt.x + 0.3, 6.3, pt.z); yelMesh.setMatrixAt(i, _sm2);
        _sm2.setPosition(pt.x + 0.3, 5.9, pt.z); grnMesh.setMatrixAt(i, _sm2);
      });
      redMesh.instanceMatrix.needsUpdate = true;
      yelMesh.instanceMatrix.needsUpdate = true;
      grnMesh.instanceMatrix.needsUpdate = true;
      scene.add(redMesh, yelMesh, grnMesh);
    }
    console.log('Traffic signals:', usedIntersections.length);
  }

  // SPEED LIMIT SIGNS along roads (white circle with red border, "40" or "60")
  {
    const speedGeo = new THREE.CylinderGeometry(0.06, 0.06, 4, 6);
    speedGeo.translate(0, 2, 0);
    const speedDiscGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.06, 16);
    speedDiscGeo.rotateX(Math.PI / 2);
    speedDiscGeo.translate(0, 4.3, 0.04);
    const speedMerged = mergeGeometries([speedGeo, speedDiscGeo], false);
    const speedMat = new THREE.MeshStandardMaterial({ color: '#e8e8e8', roughness: 0.4 });
    const speedPositions = [];
    const speedRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary') && r.pts.length >= 4 && r.w >= 10
    );
    for (const r of speedRoads) {
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 300 : 80)) {
          accDist = 0;
          const ang = Math.atan2(z2 - z1, x2 - x1);
          const side = r.w / 2 + 2;
          const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
          speedPositions.push({ x: x2 + nx, z: z2 + nz, ang, limit: r.t === 'trunk' ? '60' : '40' });
        }
      }
    }
    if (speedPositions.length) {
      const speedMesh = new THREE.InstancedMesh(speedMerged, speedMat, speedPositions.length);
      const _sm3 = new THREE.Matrix4(), _sq3 = new THREE.Quaternion(), _ss3 = new THREE.Vector3(1,1,1);
      speedPositions.forEach((sp, i) => {
        _sq3.setFromAxisAngle(new THREE.Vector3(0,1,0), -sp.ang);
        _sm3.compose(new THREE.Vector3(sp.x, 0.5, sp.z), _sq3, _ss3);
        speedMesh.setMatrixAt(i, _sm3);
      });
      speedMesh.instanceMatrix.needsUpdate = true;
      scene.add(speedMesh);
      // red ring + speed number labels
      const ringGeo = new THREE.TorusGeometry(0.55, 0.08, 8, 24);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(0, 4.3, 0.08);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#dd2020' });
      const ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, speedPositions.length);
      speedPositions.forEach((sp, i) => {
        _sq3.setFromAxisAngle(new THREE.Vector3(0,1,0), -sp.ang);
        _sm3.compose(new THREE.Vector3(sp.x, 0.5, sp.z), _sq3, _ss3);
        ringMesh.setMatrixAt(i, _sm3);
      });
      ringMesh.instanceMatrix.needsUpdate = true;
      scene.add(ringMesh);
      // speed text labels
      speedPositions.forEach((sp) => {
        const el = document.createElement('div');
        el.className = 'label label-speed';
        el.textContent = sp.limit;
        el.style.cssText = 'font-size:10px;font-weight:900;color:#ffffff;pointer-events:none;white-space:nowrap;text-shadow:0 1px 3px #000;';
        const speedLabel = new CSS2DObject(el);
        speedLabel.position.set(sp.x, 5.3, sp.z);
        scene.add(speedLabel);
        poiLabels.push(speedLabel);
      });
    }
    console.log('Speed signs:', speedPositions.length);
  }

  // ZEBRA CROSSINGS at intersections
  {
    const crossY = 0.52;
    const crossVerts = [];
    const crossRoads = city.roads.filter(r =>
      (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary') && r.pts.length >= 3 && r.w >= 8
    );
    let crossCount = 0;
    const maxCross = isFullCity ? 600 : 200;
    for (const r of crossRoads) {
      if (crossCount >= maxCross) break;
      let accDist = 0;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1];
        const segLen = Math.hypot(x2 - x1, z2 - z1);
        accDist += segLen;
        if (accDist > (isFullCity ? 250 : 60)) {
          accDist = 0;
          crossCount++;
          if (crossCount > maxCross) break;
          const dx = x2 - x1, dz = z2 - z1;
          const len = Math.hypot(dx, dz) || 1;
          const ux = dx / len, uz = dz / len;
          const nx = -uz, nz = ux;
          const hw = r.w / 2;
          const stripeW = 0.6, stripeGap = 0.5, stripeLen = 3;
          for (let s = -hw + 0.5; s < hw - 0.5; s += stripeW + stripeGap) {
            const sx = x2 + nx * s, sz = z2 + nz * s;
            const hsl = stripeLen / 2;
            crossVerts.push(
              sx - ux*hsl + nx*stripeW/2, crossY, sz - uz*hsl + nz*stripeW/2,
              sx - ux*hsl - nx*stripeW/2, crossY, sz - uz*hsl - nz*stripeW/2,
              sx + ux*hsl + nx*stripeW/2, crossY, sz + uz*hsl + nz*stripeW/2,
              sx - ux*hsl - nx*stripeW/2, crossY, sz - uz*hsl - nz*stripeW/2,
              sx + ux*hsl - nx*stripeW/2, crossY, sz + uz*hsl - nz*stripeW/2,
              sx + ux*hsl + nx*stripeW/2, crossY, sz + uz*hsl + nz*stripeW/2,
            );
          }
        }
      }
    }
    if (crossVerts.length) {
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(crossVerts, 3));
      cg.computeVertexNormals();
      const crossMesh = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
      scene.add(crossMesh);
    }
    console.log('Zebra crossings:', crossCount);
  }

  // SHOP SIGNBOARDS on buildings (3D painted boards like Bareilly)
  {
    const shopNames = [
      'श्री गणेश किराणा', 'पुणे मिसळ हाऊस', 'साई मेडिकल', 'जय भवानी STD',
      'शिवाजी बेकरी', 'महाराष्ट्र हेअर सलून', 'बालाजी स्वीट्स', 'पवार ज्वेलर्स',
      'गणपती इलेक्ट्रिकल्स', 'आनंद फर्निचर', 'शिवम टेलर्स', 'प्रतिभा साडी सेंटर',
      'कृष्ण ऑटो पार्ट्स', 'ओम टायर्स', 'विश्वकर्मा वेल्डिंग', 'सागर फ्रुट्स',
      'पाटील चिकन सेंटर', 'न्यू पूना फार्मसी', 'गुरुकृपा मोबाइल', 'अमर हार्डवेअर',
      'दीपक पान शॉप', 'श्रीराम कापड भांडार', 'माऊली मिल्क डेअरी', 'चव मसाले',
      'मल्हार बुक स्टॉल', 'तुळजा भवानी स्टोअर्स', 'महालक्ष्मी फ्लॉवर्स', 'जोशी ऑप्टिकल्स',
      'पुणे लॉंड्री', 'जय हिंद सायकल', 'सुभाष स्टेशनरी', 'विठ्ठल वडापाव',
      'कुलकर्णी मेडिकल', 'पंढरपूर मिठाई', 'सह्याद्री बेकर्स', 'छत्रपती रेस्टॉरंट',
      'Smart Mobile Hub', 'Pune Xerox Center', 'Chai Point', 'Shree Ganesh Stores',
      'Sai Electronics', 'Maharaja Hotel', 'Green Mart', 'Poona Book Depot',
      'City Gym & Fitness', 'Fast Track Courier', 'Dream Decor', 'Royal Tailors',
      'ज़री ज़रदोज़ी', 'मोबाइल रिपेयर', 'कपड़े की दुकान', 'सोने चांदी',
      'लस्सी कॉर्नर', 'पुणे स्वीट हाउस', 'बिरयानी सेंटर', 'कबाब कॉर्नर',
    ];
    const shopBgColors = [
      [0x5b, 0x21, 0xa8], // purple
      [0x1b, 0x8a, 0x2a], // green
      [0xc6, 0x28, 0x28], // red
      [0xd4, 0x6b, 0x08], // orange
      [0x1a, 0x6a, 0xaa], // blue
      [0xb7, 0x1c, 0x70], // pink/magenta
      [0x00, 0x7a, 0x7a], // teal
      [0x8a, 0x4a, 0x0a], // brown
      [0x4a, 0x14, 0x8c], // dark purple
      [0x0a, 0x6a, 0x3a], // dark green
    ];
    function makeShopTexture(name, bgColor) {
      const cvs = document.createElement('canvas');
      cvs.width = 512; cvs.height = 128;
      const ctx = cvs.getContext('2d');
      // colored background
      ctx.fillStyle = `rgb(${bgColor[0]},${bgColor[1]},${bgColor[2]})`;
      ctx.fillRect(0, 0, 512, 128);
      // border
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, 506, 122);
      // inner decorative line
      ctx.strokeStyle = `rgba(255,255,255,0.3)`;
      ctx.lineWidth = 1;
      ctx.strokeRect(8, 8, 496, 112);
      // text
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const isHindi = /[\u0900-\u097F]/.test(name);
      ctx.font = `bold ${isHindi ? 52 : 46}px ${isHindi ? 'sans-serif' : 'Arial, sans-serif'}`;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      ctx.fillText(name, 256, 64, 480);
      const tex = new THREE.CanvasTexture(cvs);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    const shopGroup = new THREE.Group();
    const maxShops = isFullCity ? 500 : 300;
    const step = Math.max(1, Math.floor(city.buildings.length / maxShops));
    let shopCount = 0;
    const boardH = 2.5, boardGap = 0.15;
    for (let bi = 0; bi < city.buildings.length && shopCount < maxShops; bi += step) {
      const b = city.buildings[bi];
      const bx = b[0], bz = b[1], bw = b[2], bd = b[3], bh = b[4];
      if (bw < 8 || bd < 8 || bh < 5) continue;
      const side = ((bi * 11) % 4);
      const faceW = (side < 2) ? bd : bw;
      if (faceW < 5) continue;
      const nameIdx = (bi * 7 + 13) % shopNames.length;
      const colorIdx = (bi * 3 + 5) % shopBgColors.length;
      // how many shops fit on this face
      const numBoards = faceW > 14 ? Math.min(3, 1 + ((bi * 13) % 3)) : faceW > 9 ? (1 + ((bi * 7) % 2)) : 1;
      const totalBoardW = faceW - 0.4;
      const singleW = totalBoardW / numBoards - boardGap;
      for (let si = 0; si < numBoards; si++) {
        const ni = (nameIdx + si) % shopNames.length;
        const ci = (colorIdx + si) % shopBgColors.length;
        const tex = makeShopTexture(shopNames[ni], shopBgColors[ci]);
        const geo = new THREE.PlaneGeometry(singleW, boardH);
        const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
        const board = new THREE.Mesh(geo, mat);
        // position on building face
        const boardY = 3.2;
        const offset = -totalBoardW / 2 + singleW / 2 + si * (singleW + boardGap);
        if (side === 0) {
          board.position.set(bx + bw / 2 + boardGap, boardY, bz + offset);
          board.rotation.y = Math.PI / 2;
        } else if (side === 1) {
          board.position.set(bx - bw / 2 - boardGap, boardY, bz + offset);
          board.rotation.y = -Math.PI / 2;
        } else if (side === 2) {
          board.position.set(bx + offset, boardY, bz + bd / 2 + boardGap);
          board.rotation.y = 0;
        } else {
          board.position.set(bx + offset, boardY, bz - bd / 2 - boardGap);
          board.rotation.y = Math.PI;
        }
        shopGroup.add(board);
      }
      shopCount++;
    }
    scene.add(shopGroup);
    console.log('Shop signboards:', shopCount, 'buildings');
  }

  // trees + night city lights
  loadmsg.textContent = 'planting trees…';
  createTrees(scene, city);
  nightLights = createNightLights(scene, city);

  // life & motion (birds, planes, kites, traffic, train)
  loadmsg.textContent = 'bringing it to life…';
  life = createLife(scene, city);

  // navigation modes (orbit / walk / drive / train / city tour)
  nav = setupNavigation(scene, camera, controls, city);

  // ROAD DIRECTION ARROWS (painted chevrons on road surface, visible in walk/drive)
  const dirArrows = [];
  {
    const ARROW_POOL = 40;
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 1.2);
    arrowShape.lineTo(-0.8, -0.4);
    arrowShape.lineTo(-0.35, -0.4);
    arrowShape.lineTo(0, 0.3);
    arrowShape.lineTo(0.35, -0.4);
    arrowShape.lineTo(0.8, -0.4);
    arrowShape.lineTo(0, 1.2);
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(-Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.7, depthWrite: false });
    for (let i = 0; i < ARROW_POOL; i++) {
      const m = new THREE.Mesh(arrowGeo, arrowMat);
      m.visible = false;
      m.position.y = 0.62;
      scene.add(m);
      dirArrows.push(m);
    }
    // build road spatial grid for arrow placement
    const arrowGrid = {};
    const arrowCell = 100;
    for (const r of city.roads) {
      if (!r.pts || r.pts.length < 2) continue;
      for (let j = 0; j < r.pts.length - 1; j++) {
        const p0 = r.pts[j], p1 = r.pts[j + 1];
        const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
        const key = `${(mx / arrowCell) | 0},${(mz / arrowCell) | 0}`;
        if (!arrowGrid[key]) arrowGrid[key] = [];
        arrowGrid[key].push({ x0: p0[0], z0: p0[1], x1: p1[0], z1: p1[1], w: r.w || 6 });
      }
    }
    let _arrowFrame = 0;
    const updateArrows = (px, pz) => {
      _arrowFrame++;
      if (_arrowFrame % 15 !== 0) return;
      const isActive = nav && (nav.mode === 'walk' || nav.mode === 'drive');
      if (!isActive) { dirArrows.forEach(a => a.visible = false); return; }
      const radius = 80;
      const segs = [];
      const gr = Math.ceil(radius / arrowCell);
      const gx = (px / arrowCell) | 0, gz = (pz / arrowCell) | 0;
      for (let dx = -gr; dx <= gr; dx++) {
        for (let dz = -gr; dz <= gr; dz++) {
          const cell = arrowGrid[`${gx + dx},${gz + dz}`];
          if (cell) segs.push(...cell);
        }
      }
      // place arrows along nearby road segments
      let ai = 0;
      const spacing = 12;
      for (const seg of segs) {
        if (ai >= dirArrows.length) break;
        const sdx = seg.x1 - seg.x0, sdz = seg.z1 - seg.z0;
        const slen = Math.sqrt(sdx * sdx + sdz * sdz);
        if (slen < 8) continue;
        const ang = Math.atan2(sdx, sdz);
        const numArr = Math.min(3, Math.floor(slen / spacing));
        for (let k = 0; k < numArr && ai < dirArrows.length; k++) {
          const t = (k + 1) / (numArr + 1);
          const ax = seg.x0 + sdx * t, az = seg.z0 + sdz * t;
          const dist = Math.abs(ax - px) + Math.abs(az - pz);
          if (dist > radius) continue;
          const arrow = dirArrows[ai++];
          arrow.position.x = ax;
          arrow.position.z = az;
          arrow.rotation.y = ang;
          arrow.visible = true;
          arrow.material.opacity = Math.max(0.15, 0.6 * (1 - dist / radius));
        }
      }
      for (; ai < dirArrows.length; ai++) dirArrows[ai].visible = false;
    };
    // expose for animate loop
    window._updateDirArrows = updateArrows;
  }

  // train removed for faster loading

  // live weather (Open-Meteo, free/no-key)
  weather = setupWeather(scene, city);

  // time-of-day segmented control (Live / Day / Evening / Night)
  const tbar = document.createElement('div'); tbar.id = 'timebar';
  [['live','Live'],['day','Day'],['evening','Evening'],['night','Night']].forEach(([t, label]) => {
    const tb = document.createElement('button');
    tb.className = 'timebtn' + (t === 'day' ? ' on' : ''); tb.dataset.t = t; tb.textContent = label;
    tb.onclick = () => setTimeMode(t);
    tbar.appendChild(tb);
  });
  document.body.appendChild(tbar);

  // minimap
  minimap = createMinimap(city);

  // optional URL params: ?time= ?mode= ?focus= ?road=
  const params = new URLSearchParams(location.search);
  const tparam = params.get('time');
  if (tparam && TIME_PRESETS[resolveMode(tparam)]) setTimeMode(tparam);
  const navMode = params.get('mode');
  if (navMode && nav) setTimeout(() => nav.setMode(navMode), 50);
  if (params.get('road') === '1') {
    const r = city.roads.find(r => r.pts.length >= 2);
    if (r) { const m = r.pts[(r.pts.length/2)|0];
      controls.target.set(m[0], 2, m[1]); camera.position.set(m[0]+18, 14, m[1]+18); }
  }
  const focus = params.get('focus');
  if (focus) {
    const lm = city.landmarks.find(l => l.name.toLowerCase().includes(focus.toLowerCase()));
    if (lm) {
      const low = params.get('low') === '1';
      controls.target.set(lm.c[0], low ? 6 : 8, lm.c[1]);
      camera.position.set(lm.c[0] + (low ? 40 : 95), low ? 16 : 72, lm.c[1] + (low ? 40 : 95));
    }
  }

  // area name tracking — find nearest station/area POI
  const _areaPois = (city.pois || []).filter(p => p.k === 'station' || p.k === 'suburb');
  let _curArea = '', _areaX = 0, _areaZ = 0;
  const areaEl = document.getElementById('area-name');
  window._findArea = function(x, z) {
    if (Math.abs(x - _areaX) < 60 && Math.abs(z - _areaZ) < 60) return _curArea;
    _areaX = x; _areaZ = z;
    let best = Infinity, name = '';
    for (const p of _areaPois) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; name = p.n; }
    }
    _curArea = name;
    if (areaEl) areaEl.textContent = name;
    return name;
  };

  // stats HUD (bilingual)
  const renderStats = (lang) => {
    const d = I18N[lang] || I18N.en;
    statsEl.innerHTML =
      `🏢 <b>${c.buildings.toLocaleString()}</b> ${d.buildings}<br/>` +
      `🛣️ <b>${c.roads}</b> ${d.roads}<br/>` +
      `🌳 <b>${c.parks}</b> ${d.parks} · 💧 <b>${c.water}</b> ${d.water}<br/>` +
      `🏰 <b>${c.landmarks}</b> ${d.landmarks} · 📍 <b>${c.pois}</b> ${d.places}`;
  };
  renderStats('en');

  // C5: search · language · share · graphics
  setupUI({ scene, camera, controls, renderer, city, nav, onLang: renderStats });

  // C4: procedural ambient sound
  sound = setupSound();

  // C7: seasonal events
  seasons = createSeasons(scene, city, camera);
  const currentEvent = seasons.getCurrentEvent();
  if (currentEvent) {
    const badge = document.createElement('div');
    badge.id = 'seasonbadge';
    badge.dataset.event = currentEvent;
    badge.textContent = I18N.en[currentEvent] || currentEvent;
    document.body.appendChild(badge);
  }

  // C7: visitor counter
  const vis = setupVisitorCounter();
  const visEl = document.createElement('div');
  visEl.id = 'visitorcount';
  visEl.dataset.count = vis.count;
  visEl.innerHTML = `👥 <b>${vis.count}</b> ${I18N.en.visitors}`;
  document.body.appendChild(visEl);
  if (vis.isReturn) {
    const vLang = new URLSearchParams(location.search).get('lang') === 'hi' ? 'hi' : 'en';
    setTimeout(() => toast(I18N[vLang].welcomeBack), 1200);
  }

  // reveal + cinematic intro
  loader.style.opacity = '0';
  setTimeout(() => {
    loader.style.display = 'none';
    const params = new URLSearchParams(location.search);
    const skipIntro = params.get('focus') || params.get('mode') || params.get('road');
    if (!skipIntro) {
      playIntro(camera, controls, city, () => {});
    }
  }, 650);
}

// ---------- WASD fly ----------
const keys = {};
addEventListener('keydown', e => (keys[e.key.toLowerCase()] = true));
addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));
function fly() {
  const sp = city_isFullCity ? 40 : 6;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
  const move = new THREE.Vector3();
  if (keys['w']) move.add(dir);
  if (keys['s']) move.sub(dir);
  if (keys['d']) move.add(right);
  if (keys['a']) move.sub(right);
  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(sp);
    camera.position.add(move);
    controls.target.add(move);
  }
}

// ---------- loop ----------
const _dir = new THREE.Vector3();
const _v = new THREE.Vector3();
function updateLabels() {
  const poiFar = city_isFullCity ? 150 : 150;
  const poiFade = city_isFullCity ? 60 : 60;
  for (const lab of poiLabels) {
    const d = lab.position.distanceTo(camera.position);
    const el = lab.element;
    const isShop = el.classList.contains('label-shop');
    const far = isShop ? 80 : poiFar;
    const fade = isShop ? 30 : poiFade;
    if (d > far) { el.style.opacity = '0'; el.style.display = 'none'; }
    else { el.style.display = ''; el.style.opacity = String(Math.max(0, Math.min(1, (far - d) / fade))); }
  }
  if (city_isFullCity) {
    const lmkFar = 400, lmkFade = 200;
    for (const lab of lmkLabels) {
      const d = lab.position.distanceTo(camera.position);
      const el = lab.element;
      if (d > lmkFar) { el.style.opacity = '0'; el.style.display = 'none'; }
      else { el.style.display = ''; el.style.opacity = String(Math.max(0, Math.min(1, (lmkFar - d) / lmkFade))); }
    }
  }
}
let _prevCamX = 0, _prevCamZ = 0, _idleFrames = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const el = clock.elapsedTime;

  // detect if camera is moving
  const camMoved = Math.abs(camera.position.x - _prevCamX) > 0.01 ||
                   Math.abs(camera.position.z - _prevCamZ) > 0.01;
  _prevCamX = camera.position.x; _prevCamZ = camera.position.z;

  if (camMoved) _idleFrames = 0;
  else _idleFrames++;

  // when idle for 2+ seconds, render every 3rd frame to save GPU
  if (_idleFrames > 120 && _idleFrames % 3 !== 0) return;

  if (!nav || nav.mode === 'orbit') { fly(); controls.update(); }
  if (nav) nav.update(dt);
  if (life) life.update(dt, el);
  if (weather) weather.update(dt);
  if (sound && nav) sound.update(dt, nav.mode, nav.driveSpeed, nav.walkMoving, nav.walkRunning);
  if (seasons) seasons.update(dt, el);

  // LOD: toggle detail objects every 10 frames
  _lodFrame++;
  if (_lodFrame % 10 === 0) {
    const cx = camera.position.x, cz = camera.position.z;
    for (const d of detailObjects) {
      const dist = Math.abs(d.x - cx) + Math.abs(d.z - cz); // manhattan for speed
      d.obj.visible = dist < d.far;
    }
  }

  // road direction arrows
  if (window._updateDirArrows) window._updateDirArrows(camera.position.x, camera.position.z);

  updateLabels();
  if (window._findArea) window._findArea(camera.position.x, camera.position.z);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  if (minimap) {
    camera.getWorldDirection(_dir);
    minimap.update(camera.position, _dir);
  }
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
});

build().catch(e => { loadmsg.textContent = 'error: ' + e.message; console.error(e); });
animate();
