import * as THREE from 'three';
import { createCharacter } from './character.js';
import { createJoystick } from './joystick.js';
import { createCollision } from './collision.js';
import { NPC_DATA } from './npc.js';

export function setupNavigation(scene, camera, controls, city) {
  let mode = 'orbit';
  const keys = {};
  addEventListener('keydown', e => (keys[e.key.toLowerCase()] = true));
  addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));

  const b = city.meta.bounds;
  const isFC = !!city.meta.full_city;
  // Road in front of Shaniwar Wada (18.521591, 73.855084)
  const SPAWN_X = 537, SPAWN_Z = 2606;
  const cx = isFC ? SPAWN_X : (b.minx + b.maxx) / 2;
  const cz = isFC ? SPAWN_Z : (b.minz + b.maxz) / 2;

  // road spatial grid for fast nearest-road lookup (avoids 47K loop)
  const ROAD_CELL = 100;
  const roadHash = new Map();
  for (const r of city.roads) {
    if (r.pts.length < 2) continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const mx = (r.pts[i][0] + r.pts[i + 1][0]) / 2;
      const mz = (r.pts[i][1] + r.pts[i + 1][1]) / 2;
      const key = ((mx / ROAD_CELL) | 0) + ',' + ((mz / ROAD_CELL) | 0);
      let list = roadHash.get(key);
      if (!list) { list = []; roadHash.set(key, list); }
      list.push(mx, mz, Math.atan2(r.pts[i + 1][1] - r.pts[i][1], r.pts[i + 1][0] - r.pts[i][0]));
    }
  }
  function findNearestRoad(tx, tz) {
    let bestD = Infinity, bestX = tx, bestZ = tz, bestAng = 0;
    const gx = (tx / ROAD_CELL) | 0, gz = (tz / ROAD_CELL) | 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cell = roadHash.get((gx + dx) + ',' + (gz + dz));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i += 3) {
          const d = (cell[i] - tx) ** 2 + (cell[i + 1] - tz) ** 2;
          if (d < bestD) { bestD = d; bestX = cell[i]; bestZ = cell[i + 1]; bestAng = cell[i + 2]; }
        }
      }
    }
    return { x: bestX, z: bestZ, ang: bestAng };
  }

  // ---- player car (SUV / crossover) ----
  const car = new THREE.Group();
  const matBody = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.35, metalness: 0.5 });
  const matGlass = new THREE.MeshStandardMaterial({ color: '#1a2a3a', roughness: 0.05, metalness: 0.8, opacity: 0.7, transparent: true });
  const matDark = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6, metalness: 0.3 });
  const matChrome = new THREE.MeshStandardMaterial({ color: '#c0c0c0', roughness: 0.1, metalness: 0.9 });
  const matRed = new THREE.MeshStandardMaterial({ color: '#cc2222', roughness: 0.3, metalness: 0.4, emissive: '#440000' });
  const matHead = new THREE.MeshStandardMaterial({ color: '#ffffee', roughness: 0.1, metalness: 0.5, emissive: '#333320' });

  // lower body (sill / skirt)
  const sill = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 2.1), matDark);
  sill.position.y = 0.5; car.add(sill);
  // main body
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.7, 2.05), matBody);
  mainBody.position.y = 0.95; mainBody.castShadow = true; car.add(mainBody);
  // hood (front slope)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.9), matBody);
  hood.position.set(1.3, 1.32, 0); hood.rotation.z = -0.12; car.add(hood);
  // cabin / greenhouse
  const cabinGeo = new THREE.BoxGeometry(2.4, 0.85, 1.85);
  const cabin = new THREE.Mesh(cabinGeo, matBody);
  cabin.position.set(-0.15, 1.72, 0); cabin.castShadow = true; car.add(cabin);
  // roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 1.8), matBody);
  roof.position.set(-0.15, 2.18, 0); car.add(roof);
  // roof rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.07), matChrome);
    rail.position.set(-0.15, 2.24, side * 0.85); car.add(rail);
  }
  // windshield (front glass, angled)
  const ws = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 1.7), matGlass);
  ws.position.set(1.0, 1.7, 0); ws.rotation.z = -0.45; car.add(ws);
  // rear window (angled)
  const rw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.6), matGlass);
  rw.position.set(-1.3, 1.65, 0); rw.rotation.z = 0.35; car.add(rw);
  // side windows
  for (const side of [-1, 1]) {
    // front side window
    const sw1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.06), matGlass);
    sw1.position.set(0.5, 1.72, side * 0.94); car.add(sw1);
    // rear side window
    const sw2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.06), matGlass);
    sw2.position.set(-0.5, 1.72, side * 0.94); car.add(sw2);
    // B-pillar between windows
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.06), matDark);
    bp.position.set(0.0, 1.72, side * 0.95); car.add(bp);
    // fender flare (SUV wheel arch)
    const ff1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.12), matDark);
    ff1.position.set(1.4, 0.65, side * 1.05); car.add(ff1);
    const ff2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.12), matDark);
    ff2.position.set(-1.4, 0.65, side * 1.05); car.add(ff2);
  }
  // front grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 1.4), matDark);
  grille.position.set(2.32, 0.95, 0); car.add(grille);
  const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 1.5), matChrome);
  grilleChrome.position.set(2.33, 0.95, 0); car.add(grilleChrome);
  // headlights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.4), matHead);
    hl.position.set(2.33, 1.05, side * 0.8); car.add(hl);
  }
  // taillights
  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.35), matRed);
    tl.position.set(-2.3, 1.05, side * 0.78); car.add(tl);
  }
  // front bumper
  const fb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 2.1), matDark);
  fb.position.set(2.35, 0.55, 0); car.add(fb);
  // rear bumper
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 2.1), matDark);
  rb.position.set(-2.35, 0.55, 0); car.add(rb);
  // wheels with rims
  for (const [wx, wz] of [[1.4, 1.05], [1.4, -1.05], [-1.4, 1.05], [-1.4, -1.05]]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16),
      new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.9 }));
    tire.rotation.x = Math.PI / 2; tire.position.set(wx, 0.42, wz); car.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 8),
      matChrome);
    rim.rotation.x = Math.PI / 2; rim.position.set(wx, 0.42, wz); car.add(rim);
  }
  car.visible = false; scene.add(car);
  const drive = { x: cx, z: cz, ang: 0, speed: 0 };

  // ---- character (3rd-person walk) ----
  const cc = createCharacter();
  cc.group.visible = false; scene.add(cc.group);
  const joy = createJoystick();
  const coll = createCollision(city);
  const walk = { x: cx, z: cz, camYaw: 0, camPitch: 0.35, facing: 0, dist: 7 };
  let dragging = false, lx = 0, ly = 0;
  const canvas = controls.domElement;
  canvas.addEventListener('pointerdown', e => { if (mode === 'walk') { dragging = true; lx = e.clientX; ly = e.clientY; } });
  addEventListener('pointerup', () => (dragging = false));
  addEventListener('pointermove', e => {
    if (mode === 'walk' && dragging) {
      walk.camYaw -= (e.clientX - lx) * 0.005; walk.camPitch += (e.clientY - ly) * 0.004;
      walk.camPitch = Math.max(0.05, Math.min(1.0, walk.camPitch));
      lx = e.clientX; ly = e.clientY;
    }
  });
  canvas.addEventListener('wheel', e => { if (mode === 'walk') { walk.dist = Math.max(3.5, Math.min(18, walk.dist + e.deltaY * 0.01)); } }, { passive: true });

  // ---- city tour (famous Pune landmarks, proper sequence) ----
  const TOUR_STOPS = [
    { name: 'Dagdusheth Halwai Ganpati', x: 707, z: 3173 },
    { name: 'Shaniwar Wada', x: 570, z: 2828 },
    { name: 'Mutha River (मुठा नदी)', x: 0, z: 2783 },
    { name: 'Deccan Gymkhana', x: -950, z: 3117 },
    { name: 'FC Road', x: -950, z: 2115 },
    { name: 'Pune University', x: -2409, z: 295 },
    { name: 'Baner Hills', x: -6269, z: -1580 },
    { name: 'Aundh', x: -4116, z: -1892 },
    { name: 'Koregaon Park', x: 4485, z: 924 },
    { name: 'Pune Railway Station', x: 2533, z: 1837 },
    { name: 'Viman Nagar', x: 7214, z: -2535 },
    { name: 'Kharadi', x: 8500, z: -1800 },
    { name: 'Hadapsar', x: 8897, z: 4197 },
    { name: 'Swargate', x: 1456, z: 4898 },
    { name: 'Kothrud', x: -4538, z: 4230 },
    { name: 'Hinjawadi IT Park', x: -10944, z: -5117 },
    { name: 'Wakad', x: -9756, z: -5042 },
    { name: 'Pimpri-Chinchwad', x: -5488, z: -8683 },
  ];
  const shots = TOUR_STOPS.map(s => [s.x, s.z]);
  const tour = { i: 0, t: 0, flyDur: 4.0, holdDur: 10.0, phase: 'fly', from: new THREE.Vector3(), fromT: new THREE.Vector3(), label: null };

  function shotFor(i) {
    const idx = i % shots.length;
    const [sx, sz] = shots[idx];
    return { pos: new THREE.Vector3(sx + 60, 50, sz + 60), target: new THREE.Vector3(sx, 8, sz), name: TOUR_STOPS[idx].name };
  }

  // tour label overlay
  const tourLabel = document.createElement('div');
  tourLabel.id = 'tour-label';
  tourLabel.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);padding:12px 28px;background:rgba(58,19,32,0.92);color:#f0b23c;font-size:20px;font-weight:bold;border-radius:8px;border:2px solid #f0b23c;z-index:999;display:none;text-align:center;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,0.5);';
  document.body.appendChild(tourLabel);

  function setMode(m) {
    mode = m;
    controls.enabled = (m === 'orbit');
    car.visible = (m === 'drive');
    cc.group.visible = (m === 'walk');
    joy.setVisible(m === 'walk' || m === 'drive');
    tourLabel.style.display = (m === 'tour') ? '' : 'none';
    document.querySelectorAll('.navbtn').forEach(x => x.classList.toggle('on', x.dataset.m === m));
    if (m === 'walk') {
      const spawnX = isFC ? SPAWN_X : controls.target.x;
      const spawnZ = isFC ? SPAWN_Z : controls.target.z;
      const f = coll.nearestFree(spawnX, spawnZ);
      walk.x = f.x; walk.z = f.z;
      const d = new THREE.Vector3(); camera.getWorldDirection(d);
      walk.camYaw = Math.atan2(-d.z, -d.x); walk.facing = Math.atan2(d.z, d.x);
      cc.group.position.set(walk.x, 0, walk.z); cc.group.rotation.y = -walk.facing;
      // snap camera behind the character immediately
      const off = new THREE.Vector3(Math.cos(walk.camPitch)*Math.cos(walk.camYaw),
        Math.sin(walk.camPitch), Math.cos(walk.camPitch)*Math.sin(walk.camYaw)).multiplyScalar(walk.dist);
      camera.position.set(walk.x + off.x, 1.3 + off.y, walk.z + off.z);
      camera.lookAt(walk.x, 1.3, walk.z);
    } else if (m === 'drive') {
      const driveSpawnX = isFC ? SPAWN_X : controls.target.x;
      const driveSpawnZ = isFC ? SPAWN_Z : controls.target.z;
      const nr = findNearestRoad(driveSpawnX, driveSpawnZ);
      drive.x = nr.x; drive.z = nr.z; drive.ang = nr.ang; drive.speed = 0;
    } else if (m === 'tour') {
      tour.i = 0; tour.t = 0; tour.phase = 'fly'; tour.from.copy(camera.position);
      tour.fromT.copy(controls.target);
    }
  }

  // ---- UI bar (scrollable bottom bar like Bareilly) ----
  const bar = document.createElement('div'); bar.id = 'navbar';
  const barScroll = document.createElement('div'); barScroll.id = 'navbar-scroll';
  bar.appendChild(barScroll);
  const navItems = [
    ['orbit','🧭 Orbit'], ['walk','🚶 Walk'], ['drive','🚗 Drive'],
    ['tour','🎬 City Tour'],
  ];
  navItems.forEach(([m, label]) => {
    const btn = document.createElement('button');
    btn.className = 'navbtn' + (m === 'orbit' ? ' on' : ''); btn.dataset.m = m; btn.textContent = label;
    btn.onclick = () => setMode(m);
    barScroll.appendChild(btn);
  });
  // quick-fly buttons for famous places
  const flyPlaces = [
    ['Shaniwar Wada', 570, 2828], ['Dagdusheth Ganpati', 707, 3173],
    ['Pune Station', 2533, 1837], ['Baner Hills', -6269, -1580],
    ['Hinjawadi', -10944, -5117], ['Koregaon Park', 4485, 924],
    ['Deccan', -950, 3117], ['Kothrud', -4538, 4230],
    ['Swargate', 1456, 4898], ['Viman Nagar', 7214, -2535],
  ];
  flyPlaces.forEach(([name, fx, fz]) => {
    const btn = document.createElement('button');
    btn.className = 'navbtn navbtn-place';
    btn.textContent = '📍 ' + name;
    btn.onclick = () => {
      const offset = isFC ? 300 : 200, h = isFC ? 250 : 180;
      controls.target.set(fx, 0, fz);
      camera.position.set(fx + offset, h, fz + offset);
    };
    barScroll.appendChild(btn);
  });
  // NPC meet buttons
  NPC_DATA.forEach(npc => {
    const btn = document.createElement('button');
    btn.className = 'navbtn navbtn-place';
    btn.style.borderColor = 'rgba(100,200,100,.4)';
    btn.textContent = '💬 ' + npc.name;
    btn.onclick = () => {
      setMode('walk');
      const spX = npc.x + 8, spZ = npc.z + 8;
      const f = coll.nearestFree(spX, spZ);
      walk.x = f.x; walk.z = f.z;
      const d = new THREE.Vector3(); camera.getWorldDirection(d);
      walk.camYaw = Math.atan2(-(npc.z - walk.z), -(npc.x - walk.x));
      walk.facing = Math.atan2(npc.z - walk.z, npc.x - walk.x);
      cc.group.position.set(walk.x, 0, walk.z);
      cc.group.rotation.y = -walk.facing;
    };
    barScroll.appendChild(btn);
  });
  // scroll arrow
  const scrollArrow = document.createElement('div'); scrollArrow.id = 'navbar-arrow';
  scrollArrow.textContent = '›';
  scrollArrow.onclick = () => barScroll.scrollBy({ left: 200, behavior: 'smooth' });
  bar.appendChild(scrollArrow);
  document.body.appendChild(bar);

  // ---- bridge elevation check ----
  const bridges = city.bridges || [];
  function getBridgeY(px, pz) {
    for (const br of bridges) {
      const dx = px - br.x, dz = pz - br.z;
      const cosA = Math.cos(br.ang), sinA = Math.sin(br.ang);
      const localX = dx * cosA + dz * sinA;
      const localZ = -dx * sinA + dz * cosA;
      if (Math.abs(localX) < br.halfW + 2 && Math.abs(localZ) < br.halfL + 2) return br.y;
    }
    return 0.5;
  }

  // ---- per-frame ----
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let _walkMoving = false, _walkRunning = false;
  function update(dt) {
    if (mode !== 'walk') { _walkMoving = false; _walkRunning = false; }
    if (mode === 'walk') {
      const run = keys['shift'] || joy.magnitude > 0.85;
      const sp = (run ? 28 : 16) * dt;
      // camera-relative horizontal axes
      fwd.set(-Math.cos(walk.camYaw), 0, -Math.sin(walk.camYaw)); // toward where camera looks
      right.set(Math.sin(walk.camYaw), 0, -Math.cos(walk.camYaw));
      const mv = tmp.set(0, 0, 0);
      if (keys['w'] || keys['arrowup']) mv.add(fwd);
      if (keys['s'] || keys['arrowdown']) mv.sub(fwd);
      if (keys['d'] || keys['arrowright']) mv.add(right);
      if (keys['a'] || keys['arrowleft']) mv.sub(right);
      // joystick (touch): y = forward, x = strafe
      if (joy.magnitude > 0.05) { mv.addScaledVector(fwd, joy.value.y); mv.addScaledVector(right, joy.value.x); }
      const mag = Math.min(1, mv.length());
      const moving = mag > 0.02;
      _walkMoving = moving; _walkRunning = run;
      if (moving) {
        mv.normalize();
        const step = sp * mag;
        const nx = walk.x + mv.x * step, nz = walk.z + mv.z * step;
        // collision with wall-sliding
        if (!coll.blocked(nx, nz)) { walk.x = nx; walk.z = nz; }
        else {
          if (!coll.blocked(nx, walk.z)) walk.x = nx;
          if (!coll.blocked(walk.x, nz)) walk.z = nz;
        }
        walk.facing = Math.atan2(mv.z, mv.x);
      }
      // smooth turn to facing
      let cur = cc.group.rotation.y, want = -walk.facing;
      let diff = ((want - cur + Math.PI) % (Math.PI*2)) - Math.PI;
      cc.group.rotation.y = cur + diff * Math.min(1, 12 * dt);
      const walkY = getBridgeY(walk.x, walk.z);
      cc.group.position.set(walk.x, walkY, walk.z);
      cc.update(dt, moving, run ? 100 : 55);
      // 3rd-person camera behind character
      const off = tmp2.set(Math.cos(walk.camPitch)*Math.cos(walk.camYaw),
        Math.sin(walk.camPitch), Math.cos(walk.camPitch)*Math.sin(walk.camYaw)).multiplyScalar(walk.dist);
      camera.position.lerp(new THREE.Vector3(walk.x + off.x, walkY + 0.8 + off.y, walk.z + off.z), Math.min(1, 10*dt));
      camera.lookAt(walk.x, walkY + 0.8, walk.z);
    } else if (mode === 'drive') {
      const accel = 18, maxv = 30, steerRate = 2.2;
      // throttle & steer from keyboard OR joystick
      let throttle = (keys['w']||keys['arrowup']?1:0) - (keys['s']||keys['arrowdown']?1:0);
      let steer = (keys['a']||keys['arrowleft']?1:0) - (keys['d']||keys['arrowright']?1:0);
      if (joy.magnitude > 0.05) { throttle += joy.value.y; steer += -joy.value.x; }
      throttle = Math.max(-1, Math.min(1, throttle));
      steer = Math.max(-1, Math.min(1, steer));
      if (throttle !== 0) drive.speed += accel * throttle * dt;
      else drive.speed *= (1 - 1.5 * dt);
      drive.speed = Math.max(-maxv*0.4, Math.min(maxv, drive.speed));
      drive.ang -= steer * steerRate * dt * (drive.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(drive.speed)/8);
      const ndx = drive.x + Math.cos(drive.ang) * drive.speed * dt;
      const ndz = drive.z + Math.sin(drive.ang) * drive.speed * dt;
      if (!coll.blocked(ndx, ndz)) { drive.x = ndx; drive.z = ndz; }
      else {
        if (!coll.blocked(ndx, drive.z)) drive.x = ndx;
        else if (!coll.blocked(drive.x, ndz)) drive.z = ndz;
        else drive.speed = 0; // hit a wall head-on
      }
      const driveY = getBridgeY(drive.x, drive.z);
      car.position.set(drive.x, driveY, drive.z); car.rotation.y = -drive.ang;
      fwd.set(Math.cos(drive.ang), 0, Math.sin(drive.ang));
      const want = tmp.set(drive.x, 0, drive.z).addScaledVector(fwd, -14); want.y = driveY + 7.5;
      camera.position.lerp(want, Math.min(1, 6 * dt));
      camera.lookAt(tmp2.set(drive.x, driveY + 2.5, drive.z).addScaledVector(fwd, 6));
    } else if (mode === 'tour') {
      tour.t += dt;
      const s = shotFor(tour.i);
      tourLabel.textContent = '📍 ' + s.name;
      tourLabel.style.display = '';
      if (tour.phase === 'fly') {
        const k = Math.min(1, tour.t / tour.flyDur);
        const e = k < 0.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2;
        camera.position.lerpVectors(tour.from, s.pos, e);
        controls.target.lerpVectors(tour.fromT, s.target, e);
        camera.lookAt(controls.target);
        if (tour.t >= tour.flyDur) { tour.phase = 'hold'; tour.t = 0; }
      } else {
        camera.position.copy(s.pos);
        controls.target.copy(s.target);
        camera.lookAt(controls.target);
        if (tour.t >= tour.holdDur) {
          tour.i++;
          if (tour.i >= shots.length) { setMode('orbit'); return; }
          tour.t = 0; tour.phase = 'fly';
          tour.from.copy(camera.position); tour.fromT.copy(controls.target);
        }
      }
    }
  }

  return {
    update, get mode() { return mode; }, setMode,
    get driveSpeed() { return drive.speed; },
    get walkMoving() { return _walkMoving; },
    get walkRunning() { return _walkRunning; },
    get playerX() { return mode === 'walk' ? walk.x : mode === 'drive' ? drive.x : controls.target.x; },
    get playerZ() { return mode === 'walk' ? walk.z : mode === 'drive' ? drive.z : controls.target.z; },
  };
}
