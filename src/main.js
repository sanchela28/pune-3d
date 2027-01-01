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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

// ---------- scene ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#d9b47a', 700, 2600);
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
const clock = new THREE.Clock();

const TIME_PRESETS = {
  day: {
    sunPos: [-500, 650, 300], sun: '#ffd9a0', sunI: 1.5,
    hemi: '#bcd3ff', hemiG: '#2a2320', hemiI: 0.9, amb: '#4a5a78', ambI: 0.35,
    skyTop: '#163a63', skyBot: '#e0a85c', fog: '#d9b47a', fogN: 700, fogF: 2600, lights: false,
  },
  evening: {
    sunPos: [-640, 180, 120], sun: '#ff8a3a', sunI: 1.2,
    hemi: '#caa0b0', hemiG: '#2a1c18', hemiI: 0.6, amb: '#5a3a40', ambI: 0.4,
    skyTop: '#2a2a5a', skyBot: '#ff7a4a', fog: '#b56a4a', fogN: 500, fogF: 2400, lights: true,
  },
  night: {
    sunPos: [-300, 420, 260], sun: '#9fb6e0', sunI: 0.35,
    hemi: '#2a3a5c', hemiG: '#0a0d14', hemiI: 0.5, amb: '#1a2440', ambI: 0.3,
    skyTop: '#05070f', skyBot: '#16233c', fog: '#0c1322', fogN: 500, fogF: 2200, lights: true,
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
const hemi = new THREE.HemisphereLight('#bcd3ff', '#2a2320', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd9a0', 1.5);
sun.position.set(-500, 650, 300);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = -700; sc.right = 700; sc.top = 700; sc.bottom = -700;
sc.near = 10; sc.far = 2500;
sun.shadow.bias = -0.0004;
scene.add(sun);
const amb = new THREE.AmbientLight('#4a5a78', 0.35);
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
    camera.far = 30000; camera.updateProjectionMatrix();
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
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(gw, gd),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(cx, -0.1, cz);
  ground.receiveShadow = !isFullCity;
  scene.add(ground);
  controls.target.set(cx, 0, cz);
  camera.position.set(cx + (isFullCity ? 3000 : 320), isFullCity ? 4000 : 360, cz + (isFullCity ? 4500 : 480));

  // BUILDINGS (procedural textured facades — windows, shops, roofs, tanks)
  loadmsg.textContent = 'raising ' + c.buildings + ' buildings…';
  buildTexturedBuildings(scene, city);

  // ROADS (batch in chunks for large datasets)
  loadmsg.textContent = 'laying ' + c.roads + ' roads…';
  const roadMat = new THREE.MeshStandardMaterial({ color: '#2b3340', roughness: 1 });
  const CHUNK = 5000;
  for (let i = 0; i < city.roads.length; i += CHUNK) {
    const slice = city.roads.slice(i, i + CHUNK);
    const geos = slice.map(r => roadRibbon(r.pts, r.w, 0.15)).filter(Boolean);
    if (geos.length) {
      const rm = mergeGeometries(geos, false);
      scene.add(new THREE.Mesh(rm, roadMat));
    }
  }
  // RAILS
  const railGeos = city.rails.map(r => roadRibbon(r.pts, 3, 0.2)).filter(Boolean);
  if (railGeos.length) {
    const rm = mergeGeometries(railGeos, false);
    scene.add(new THREE.Mesh(rm, new THREE.MeshStandardMaterial({ color: '#4a3b2a', roughness: 1 })));
  }
  // RUNWAYS (airport)
  if (city.runways && city.runways.length) {
    const rwGeos = city.runways.map(r => roadRibbon(r.pts, r.w, 0.3)).filter(Boolean);
    if (rwGeos.length) {
      const rm = mergeGeometries(rwGeos, false);
      scene.add(new THREE.Mesh(rm, new THREE.MeshStandardMaterial({ color: '#4a4e56', roughness: 0.7 })));
    }
  }
  // WATER
  const waterGeos = city.water.map(w => areaShape(w.pts, 0.25)).filter(Boolean);
  if (waterGeos.length) {
    const wm = mergeGeometries(waterGeos, false);
    scene.add(new THREE.Mesh(wm, new THREE.MeshStandardMaterial({ color: '#163f5e', roughness: 0.18, metalness: 0.65 })));
  }
  // PARKS
  const parkGeos = city.parks.map(p => areaShape(p.pts, 0.1)).filter(Boolean);
  if (parkGeos.length) {
    const pm = mergeGeometries(parkGeos, false);
    scene.add(new THREE.Mesh(pm, new THREE.MeshStandardMaterial({ color: '#24402a', roughness: 1 })));
  }

  // POI labels (subtle dot + name) — limit count for full city
  const importantPOIs = new Set(['hospital','university','college','station','aerodrome','place_of_worship']);
  const filteredPois = isFullCity
    ? city.pois.filter(p => importantPOIs.has(p.k))
    : city.pois;
  const poiGeo = new THREE.SphereGeometry(0.7, 6, 6);
  const poiMat = new THREE.MeshBasicMaterial({ color: '#ffb24d' });
  const poiDots = new THREE.InstancedMesh(poiGeo, poiMat, filteredPois.length);
  const _m = new THREE.Matrix4();
  filteredPois.forEach((p, i) => {
    _m.setPosition(p.x, 6, p.z);
    poiDots.setMatrixAt(i, _m);
    const lab = makeLabel(p.n, 'poi');
    lab.position.set(p.x, 8, p.z);
    scene.add(lab);
    poiLabels.push(lab);
  });
  scene.add(poiDots);

  // LANDMARKS (hand-modeled) + their labels
  loadmsg.textContent = 'building landmarks…';
  lmkLabels = buildLandmarks(scene, city, makeLabel);

  // trees + night city lights
  loadmsg.textContent = 'planting trees…';
  createTrees(scene, city);
  nightLights = createNightLights(scene, city);

  // life & motion (birds, planes, kites, traffic, train)
  loadmsg.textContent = 'bringing it to life…';
  life = createLife(scene, city);

  // navigation modes (orbit / walk / drive / city tour)
  nav = setupNavigation(scene, camera, controls, city);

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

  // area name in HUD
  const subEl = document.querySelector('#hud .sub');
  if (subEl) subEl.textContent = city.meta.name;

  // stats HUD (bilingual)
  const renderStats = (lang) => {
    const d = I18N[lang] || I18N.en;
    statsEl.innerHTML =
      `🏢 <b>${c.buildings.toLocaleString()}</b> ${d.buildings}<br/>` +
      `🛣️ <b>${c.roads}</b> ${d.roads} · 🚉 <b>${c.rails}</b> ${d.rail}<br/>` +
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
  // fade POI labels by camera distance to reduce clutter
  for (const lab of poiLabels) {
    const d = lab.position.distanceTo(camera.position);
    const el = lab.element;
    if (d > 420) { el.style.opacity = '0'; }
    else { el.style.opacity = String(Math.max(0, Math.min(1, (420 - d) / 240))); }
  }
}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const el = clock.elapsedTime;
  if (!nav || nav.mode === 'orbit') { fly(); controls.update(); }
  if (nav) nav.update(dt);
  if (life) life.update(dt, el);
  if (weather) weather.update(dt);
  if (sound && nav) sound.update(dt, nav.mode, nav.driveSpeed, nav.walkMoving, nav.walkRunning);
  if (seasons) seasons.update(dt, el);
  updateLabels();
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
