import * as THREE from 'three';
import { createCharacter } from './character.js';
import { createJoystick } from './joystick.js';
import { createCollision } from './collision.js';

export function setupNavigation(scene, camera, controls, city) {
  let mode = 'orbit';
  const keys = {};
  addEventListener('keydown', e => (keys[e.key.toLowerCase()] = true));
  addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));

  const b = city.meta.bounds;
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;

  // ---- player car (for drive) ----
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2),
    new THREE.MeshStandardMaterial({ color: '#d94f4f', roughness: 0.4, metalness: 0.4 }));
  body.position.y = 0.8; body.castShadow = true; car.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.7),
    new THREE.MeshStandardMaterial({ color: '#8fb0c4', roughness: 0.2, metalness: 0.3 }));
  cab.position.set(-0.2, 1.6, 0); car.add(cab);
  for (const [wx, wz] of [[1.5,1],[1.5,-1],[-1.5,1],[-1.5,-1]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.4,10),
      new THREE.MeshStandardMaterial({ color:'#111' }));
    w.rotation.x = Math.PI/2; w.position.set(wx,0.5,wz); car.add(w);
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

  // ---- city tour ----
  const shots = (city.landmarks.length ? city.landmarks.map(l => l.c) : [])
    .concat([[cx, cz]]);
  const tour = { i: 0, t: 0, dur: 4.5, from: new THREE.Vector3(), fromT: new THREE.Vector3() };

  function shotFor(i) {
    const [sx, sz] = shots[i % shots.length];
    return { pos: new THREE.Vector3(sx + 45, 38, sz + 45), target: new THREE.Vector3(sx, 8, sz) };
  }

  function setMode(m) {
    mode = m;
    controls.enabled = (m === 'orbit');
    car.visible = (m === 'drive');
    cc.group.visible = (m === 'walk');
    joy.setVisible(m === 'walk' || m === 'drive');
    document.querySelectorAll('.navbtn').forEach(x => x.classList.toggle('on', x.dataset.m === m));
    if (m === 'walk') {
      const f = coll.nearestFree(controls.target.x, controls.target.z);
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
      const f = coll.nearestFree(controls.target.x, controls.target.z);
      drive.x = f.x; drive.z = f.z; drive.ang = 0; drive.speed = 0;
    } else if (m === 'tour') {
      tour.i = 0; tour.t = tour.dur; tour.from.copy(camera.position);
      tour.fromT.copy(controls.target);
    }
  }

  // ---- UI bar ----
  const bar = document.createElement('div'); bar.id = 'navbar';
  [['orbit','🧭 Orbit'],['walk','🚶 Walk'],['drive','🚗 Drive'],['tour','🎬 City Tour']]
    .forEach(([m, label]) => {
      const btn = document.createElement('button');
      btn.className = 'navbtn' + (m === 'orbit' ? ' on' : ''); btn.dataset.m = m; btn.textContent = label;
      btn.onclick = () => setMode(m);
      bar.appendChild(btn);
    });
  document.body.appendChild(bar);

  // ---- per-frame ----
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let _walkMoving = false, _walkRunning = false;
  function update(dt) {
    if (mode !== 'walk') { _walkMoving = false; _walkRunning = false; }
    if (mode === 'walk') {
      const run = keys['shift'] || joy.magnitude > 0.85;
      const sp = (run ? 9 : 4.5) * dt;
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
      cc.group.position.set(walk.x, cc.group.position.y, walk.z);
      cc.update(dt, moving, run ? 100 : 55);
      // 3rd-person camera behind character
      const off = tmp2.set(Math.cos(walk.camPitch)*Math.cos(walk.camYaw),
        Math.sin(walk.camPitch), Math.cos(walk.camPitch)*Math.sin(walk.camYaw)).multiplyScalar(walk.dist);
      camera.position.lerp(new THREE.Vector3(walk.x + off.x, 1.3 + off.y, walk.z + off.z), Math.min(1, 10*dt));
      camera.lookAt(walk.x, 1.3, walk.z);
    } else if (mode === 'drive') {
      const accel = 42, maxv = 70, steerRate = 1.9;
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
      car.position.set(drive.x, 0, drive.z); car.rotation.y = -drive.ang;
      fwd.set(Math.cos(drive.ang), 0, Math.sin(drive.ang));
      const want = tmp.set(drive.x, 0, drive.z).addScaledVector(fwd, -13); want.y = 7;
      camera.position.lerp(want, Math.min(1, 6 * dt));
      camera.lookAt(tmp2.set(drive.x, 2.5, drive.z).addScaledVector(fwd, 5));
    } else if (mode === 'tour') {
      tour.t += dt;
      const s = shotFor(tour.i); const k = Math.min(1, tour.t / tour.dur);
      const e = k < 0.5 ? 2*k*k : 1-Math.pow(-2*k+2,2)/2; // ease in-out
      camera.position.lerpVectors(tour.from, s.pos, e);
      controls.target.lerpVectors(tour.fromT, s.target, e);
      camera.lookAt(controls.target);
      if (tour.t >= tour.dur) { tour.i++; tour.t = 0; tour.from.copy(camera.position); tour.fromT.copy(controls.target); }
    }
  }

  return {
    update, get mode() { return mode; }, setMode,
    get driveSpeed() { return drive.speed; },
    get walkMoving() { return _walkMoving; },
    get walkRunning() { return _walkRunning; },
  };
}
