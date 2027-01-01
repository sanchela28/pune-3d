import * as THREE from 'three';

function detectEvent() {
  const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  if (m === 1 && day >= 20 && day <= 30) return 'republic-day';
  if ((m === 2 && day >= 25) || (m === 3 && day <= 15)) return 'holi';
  if ((m === 6 && day >= 15) || m === 7 || m === 8 || (m === 9 && day <= 15)) return 'monsoon';
  if (m === 8 && day >= 10 && day <= 20) return 'independence-day';
  if ((m === 10 && day >= 15) || (m === 11 && day <= 15)) return 'diwali';
  if (m === 12 || m === 1 || (m === 2 && day < 25)) return 'winter';
  return null;
}

// ---- DIWALI: floating diyas (emissive spheres) + string lights ----
function setupDiwali(scene, city) {
  const group = new THREE.Group();
  const b = city.meta.bounds;
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;

  // diyas near landmarks
  const diyaGeo = new THREE.SphereGeometry(0.5, 8, 6);
  const diyaMat = new THREE.MeshBasicMaterial({ color: '#ff8a20' });
  const diyas = [];
  const positions = [];
  city.landmarks.forEach(l => {
    for (let i = 0; i < 12; i++) {
      const x = l.c[0] + (Math.random() - 0.5) * 40;
      const z = l.c[1] + (Math.random() - 0.5) * 40;
      positions.push({ x, y: 0.5 + Math.random() * 2, z });
    }
  });
  // scatter more across the city
  for (let i = 0; i < 60; i++) {
    positions.push({
      x: cx + (Math.random() - 0.5) * (b.maxx - b.minx),
      y: 0.4 + Math.random() * 1.5,
      z: cz + (Math.random() - 0.5) * (b.maxz - b.minz),
    });
  }
  const diyaMesh = new THREE.InstancedMesh(diyaGeo, diyaMat, positions.length);
  const M = new THREE.Matrix4();
  positions.forEach((p, i) => {
    M.makeTranslation(p.x, p.y, p.z);
    diyaMesh.setMatrixAt(i, M);
  });
  group.add(diyaMesh);

  // point lights near landmarks for warm glow (limited count for perf)
  const lights = [];
  city.landmarks.slice(0, 4).forEach(l => {
    const pl = new THREE.PointLight('#ff9a30', 2, 50, 1.5);
    pl.position.set(l.c[0], 5, l.c[1]);
    group.add(pl);
    lights.push(pl);
  });

  // string lights: lines with glowing dots between nearby buildings
  const stringGeo = new THREE.SphereGeometry(0.3, 5, 5);
  const stringMat = new THREE.MeshBasicMaterial({ color: '#ffe066' });
  const stringDots = [];
  const roads = city.roads.slice(0, 15);
  roads.forEach(r => {
    for (let i = 0; i < r.pts.length - 1; i += 3) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[Math.min(i + 3, r.pts.length - 1)];
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const dots = Math.floor(dist / 3);
      for (let k = 0; k < dots; k++) {
        const t = k / dots;
        const m = new THREE.Mesh(stringGeo, stringMat);
        m.position.set(
          x1 + (x2 - x1) * t, 8 + Math.sin(t * Math.PI) * 2,
          z1 + (z2 - z1) * t
        );
        group.add(m);
        stringDots.push(m);
      }
    }
  });

  scene.add(group);
  return {
    update(dt, el) {
      // flicker diyas
      diyaMat.color.setHex(el % 0.3 < 0.15 ? 0xff8a20 : 0xffaa40);
      lights.forEach((l, i) => {
        l.intensity = 1.5 + Math.sin(el * 3 + i * 1.7) * 0.8;
      });
    },
  };
}

// ---- HOLI: colorful powder clouds ----
function setupHoli(scene, city) {
  const b = city.meta.bounds;
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
  const w = b.maxx - b.minx, d = b.maxz - b.minz;
  const colors = [0xe84393, 0xfdcb6e, 0x00b894, 0x6c5ce7, 0xe17055, 0x0984e3];
  const N = 1200;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const c3 = new THREE.Color();
  for (let i = 0; i < N; i++) {
    pos[i * 3] = cx + (Math.random() - 0.5) * w;
    pos[i * 3 + 1] = Math.random() * 12;
    pos[i * 3 + 2] = cz + (Math.random() - 0.5) * d;
    c3.setHex(colors[(Math.random() * colors.length) | 0]);
    col[i * 3] = c3.r; col[i * 3 + 1] = c3.g; col[i * 3 + 2] = c3.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 3.5, vertexColors: true, transparent: true, opacity: 0.45,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);

  // color splatters on ground (flat colored circles)
  const splatGeo = new THREE.CircleGeometry(1.5, 8);
  splatGeo.rotateX(-Math.PI / 2);
  const splatMesh = new THREE.InstancedMesh(splatGeo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 }), 80);
  const M = new THREE.Matrix4(), S = new THREE.Vector3();
  for (let i = 0; i < 80; i++) {
    const sc = 0.8 + Math.random() * 2;
    S.set(sc, 1, sc);
    M.compose(
      new THREE.Vector3(cx + (Math.random() - 0.5) * w, 0.2, cz + (Math.random() - 0.5) * d),
      new THREE.Quaternion(), S
    );
    splatMesh.setMatrixAt(i, M);
    splatMesh.setColorAt(i, c3.setHex(colors[(Math.random() * colors.length) | 0]));
  }
  if (splatMesh.instanceColor) splatMesh.instanceColor.needsUpdate = true;
  scene.add(splatMesh);

  return {
    update(dt, el) {
      const p = geo.attributes.position.array;
      for (let i = 0; i < N; i++) {
        p[i * 3] += Math.sin(el + i) * 0.15;
        p[i * 3 + 1] += dt * 0.5;
        p[i * 3 + 2] += Math.cos(el + i * 0.7) * 0.15;
        if (p[i * 3 + 1] > 15) p[i * 3 + 1] = 0;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---- MONSOON: heavier rain + puddles ----
function setupMonsoon(scene, city) {
  const b = city.meta.bounds;
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
  const w = b.maxx - b.minx + 200, d = b.maxz - b.minz + 200;

  // extra dense rain
  const N = 6000;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = cx + (Math.random() - 0.5) * w;
    pos[i * 3 + 1] = Math.random() * 250;
    pos[i * 3 + 2] = cz + (Math.random() - 0.5) * d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: '#8ab4d8', size: 2, transparent: true, opacity: 0.5, depthWrite: false,
  });
  const rain = new THREE.Points(geo, mat);
  scene.add(rain);

  // puddles (reflective circles on roads)
  const puddleGeo = new THREE.CircleGeometry(2, 12);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#2a4a6a', roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.7,
  });
  const puddles = [];
  const roadPts = city.roads.flatMap(r => r.pts);
  for (let i = 0; i < 40 && i < roadPts.length; i++) {
    const [rx, rz] = roadPts[(Math.random() * roadPts.length) | 0];
    const pm = new THREE.Mesh(puddleGeo, puddleMat);
    pm.position.set(rx + (Math.random() - 0.5) * 4, 0.18, rz + (Math.random() - 0.5) * 4);
    const s = 0.8 + Math.random() * 1.5;
    pm.scale.set(s, 1, s);
    scene.add(pm);
    puddles.push(pm);
  }

  return {
    update(dt) {
      const p = geo.attributes.position.array;
      for (let i = 1; i < p.length; i += 3) {
        p[i] -= 200 * dt;
        if (p[i] < 0) p[i] = 250;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---- REPUBLIC DAY / INDEPENDENCE DAY: tricolor flags + accent lights ----
function setupTricolor(scene, city) {
  const group = new THREE.Group();
  const flagColors = [0xff9933, 0xffffff, 0x138808]; // saffron, white, green

  city.landmarks.forEach(l => {
    // flag pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 12, 6),
      new THREE.MeshStandardMaterial({ color: '#888', metalness: 0.6 })
    );
    pole.position.set(l.c[0], 18, l.c[1]);
    group.add(pole);

    // flag: 3 horizontal stripes
    const flagW = 5, stripeH = 1.2;
    flagColors.forEach((c, i) => {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(flagW, stripeH),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
      );
      stripe.position.set(l.c[0] + flagW / 2 + 0.15, 24 - i * stripeH - stripeH / 2, l.c[1]);
      group.add(stripe);
    });

    // Ashoka Chakra (simple ring on the white stripe)
    const chakra = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#000080' })
    );
    chakra.position.set(l.c[0] + flagW / 2 + 0.15, 24 - stripeH - stripeH / 2, l.c[1] + 0.01);
    group.add(chakra);

    // tricolor accent light
    const tl = new THREE.PointLight('#ff9933', 1.5, 40);
    tl.position.set(l.c[0], 10, l.c[1]);
    group.add(tl);
  });

  scene.add(group);
  return {
    update(dt, el) {
      // gentle flag wave via children rotation
      group.children.forEach(c => {
        if (c.geometry && c.geometry.type === 'PlaneGeometry') {
          c.rotation.y = Math.sin(el * 2) * 0.12;
        }
      });
    },
  };
}

// ---- WINTER: fog + warm tint + breath particles ----
function setupWinter(scene, city, camera) {
  const b = city.meta.bounds;
  const origFogNear = scene.fog.near, origFogFar = scene.fog.far;
  scene.fog.near = Math.max(200, origFogNear - 300);
  scene.fog.far = Math.max(800, origFogFar - 600);

  // breath particles near camera (visible in walk mode)
  const N = 30;
  const pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: '#dde8f0', size: 1.2, transparent: true, opacity: 0.35,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const breath = new THREE.Points(geo, mat);
  scene.add(breath);

  const velocities = [];
  for (let i = 0; i < N; i++) {
    velocities.push({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0 });
  }
  let spawnTimer = 0;

  return {
    update(dt, el) {
      spawnTimer -= dt;
      const p = geo.attributes.position.array;

      // spawn new breath particles from camera position
      if (spawnTimer <= 0) {
        for (let i = 0; i < N; i++) {
          if (velocities[i].life <= 0) {
            p[i * 3] = camera.position.x + (Math.random() - 0.5) * 2;
            p[i * 3 + 1] = camera.position.y - 0.5;
            p[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 2;
            velocities[i].vx = (Math.random() - 0.5) * 0.5;
            velocities[i].vy = 0.3 + Math.random() * 0.3;
            velocities[i].vz = (Math.random() - 0.5) * 0.5;
            velocities[i].life = velocities[i].maxLife = 1.5 + Math.random();
            spawnTimer = 0.15;
            break;
          }
        }
      }

      for (let i = 0; i < N; i++) {
        const v = velocities[i];
        if (v.life > 0) {
          v.life -= dt;
          p[i * 3] += v.vx * dt;
          p[i * 3 + 1] += v.vy * dt;
          p[i * 3 + 2] += v.vz * dt;
        } else {
          p[i * 3 + 1] = -100;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export function createSeasons(scene, city, camera) {
  const event = detectEvent();
  let handler = null;

  if (event === 'diwali') handler = setupDiwali(scene, city);
  else if (event === 'holi') handler = setupHoli(scene, city);
  else if (event === 'monsoon') handler = setupMonsoon(scene, city);
  else if (event === 'republic-day' || event === 'independence-day') handler = setupTricolor(scene, city);
  else if (event === 'winter') handler = setupWinter(scene, city, camera);

  return {
    update(dt, el) { if (handler) handler.update(dt, el); },
    getCurrentEvent() { return event; },
  };
}
