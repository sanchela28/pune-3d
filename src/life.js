import * as THREE from 'three';

// ---- path helper: move along a polyline [[x,z],...] with wrap ----
class Path {
  constructor(pts) {
    this.pts = pts; this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]);
      this.cum.push(this.cum[i-1] + d);
    }
    this.total = this.cum[this.cum.length - 1] || 1;
  }
  at(dist) {
    let d = ((dist % this.total) + this.total) % this.total;
    let i = 1; while (i < this.cum.length && this.cum[i] < d) i++;
    const a = this.pts[i-1], b = this.pts[i] || a;
    const seg = (this.cum[i] - this.cum[i-1]) || 1;
    const t = (d - this.cum[i-1]) / seg;
    return { x: a[0] + (b[0]-a[0])*t, z: a[1] + (b[1]-a[1])*t,
             ang: Math.atan2(b[1]-a[1], b[0]-a[0]) };
  }
}

function addBox(pos, x0,y0,z0, x1,y1,z1) {
  const v=[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]];
  const f=[[0,1,2,3],[7,6,5,4],[4,5,1,0],[6,7,3,2],[5,6,2,1],[7,4,0,3]];
  for(const fc of f) for(const tri of [[0,1,2],[0,2,3]]) for(const i of tri) pos.push(...v[fc[i]]);
}
function geoFrom(pos){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals(); return g; }

export function createLife(scene, city) {
  const updaters = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0,1,0);
  const S = new THREE.Vector3(1,1,1);

  // ---------------- TRAFFIC ----------------
  const carPos = [];
  addBox(carPos, -2.1,0,-0.95, 2.1,1.0,0.95);      // body (long axis X)
  addBox(carPos, -1.1,1.0,-0.8, 0.9,1.7,0.8);       // cabin
  const carGeo = geoFrom(carPos);
  const okTypes = new Set(['trunk','primary','secondary','tertiary','residential','living_street','unclassified']);
  const roads = city.roads.filter(r => okTypes.has(r.t) && r.pts.length >= 2);
  const cars = [];
  const isFullCity = !!city.meta.full_city;
  const N_CARS = isFullCity ? Math.min(300, roads.length) : Math.min(70, roads.length * 2);
  for (let i = 0; i < N_CARS; i++) {
    const r = roads[(Math.random()*roads.length)|0];
    const p = new Path(r.pts); if (p.total < 25) continue;
    cars.push({ p, d: Math.random()*p.total, v: (6+Math.random()*10)*(Math.random()<0.5?1:-1),
                side: (Math.random()<0.5?1:-1)*2 });
  }
  const carMesh = new THREE.InstancedMesh(carGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 }), cars.length);
  carMesh.castShadow = true;
  const palette = ['#d94f4f','#4f7bd9','#e0e0e0','#2b2b2b','#e0a92e','#3aa76d','#8a8f98','#c24a6a'];
  cars.forEach((c,i)=> carMesh.setColorAt(i, new THREE.Color(palette[(Math.random()*palette.length)|0])));
  if (carMesh.instanceColor) carMesh.instanceColor.needsUpdate = true;
  scene.add(carMesh);
  window.__carCount = cars.length;
  updaters.push((dt)=>{
    cars.forEach((c,i)=>{
      c.d += c.v*dt;
      const a = c.p.at(c.d);
      const nx = Math.sin(a.ang)*c.side, nz = -Math.cos(a.ang)*c.side; // lane offset
      Q.setFromAxisAngle(UP, -a.ang + (c.v<0?Math.PI:0));
      M.compose(new THREE.Vector3(a.x+nx, 0.6, a.z+nz), Q, S);
      carMesh.setMatrixAt(i, M);
    });
    carMesh.instanceMatrix.needsUpdate = true;
  });

  // ---------------- BIRDS ----------------
  const bpos = []; // a simple V bird
  bpos.push(0,0,0, -1.4,0.3,-0.9, 0,0,-0.25);
  bpos.push(0,0,0, 1.4,0.3,-0.9, 0,0,-0.25);
  const birdGeo = geoFrom(bpos);
  const b = city.meta.bounds; const cxm=(b.minx+b.maxx)/2, czm=(b.minz+b.maxz)/2;
  const N_BIRDS = 34;
  const birdMesh = new THREE.InstancedMesh(birdGeo,
    new THREE.MeshStandardMaterial({ color:'#2a2a2a', side:THREE.DoubleSide, roughness:1 }), N_BIRDS);
  scene.add(birdMesh);
  const birds = [];
  for (let i=0;i<N_BIRDS;i++) birds.push({
    cx: cxm+(Math.random()-0.5)*500, cz: czm+(Math.random()-0.5)*500,
    r: 40+Math.random()*120, h: 70+Math.random()*90, ph: Math.random()*6.28,
    sp: 0.25+Math.random()*0.35, flap: Math.random()*6.28 });
  updaters.push((dt, el)=>{
    birds.forEach((bd,i)=>{
      const ang = bd.ph + el*bd.sp;
      const x = bd.cx + Math.cos(ang)*bd.r, z = bd.cz + Math.sin(ang)*bd.r;
      const y = bd.h + Math.sin(el*2+bd.ph)*4;
      Q.setFromEuler(new THREE.Euler(Math.sin(el*8+bd.flap)*0.3, -ang+Math.PI/2, 0.2));
      M.compose(new THREE.Vector3(x,y,z), Q, new THREE.Vector3(3,3,3));
      birdMesh.setMatrixAt(i, M);
    });
    birdMesh.instanceMatrix.needsUpdate = true;
  });

  // ---------------- PLANE ----------------
  const pl = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,14,10),
    new THREE.MeshStandardMaterial({color:'#e8edf2',roughness:0.4,metalness:0.3}));
  body.rotation.z = Math.PI/2; pl.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(3,0.4,16),
    new THREE.MeshStandardMaterial({color:'#cdd6df'})); pl.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(2,3,0.3),
    new THREE.MeshStandardMaterial({color:'#cdd6df'})); tail.position.set(-6,1.4,0); pl.add(tail);
  pl.scale.setScalar(2.2); scene.add(pl);
  const span = Math.max(b.maxx-b.minx, b.maxz-b.minz)+900;
  updaters.push((dt, el)=>{
    const t = (el*22) % span;
    pl.position.set(b.minx-450+t, 230, czm-180);
    pl.rotation.y = 0;
  });

  // ---------------- PEDESTRIANS (detailed) ----------------
  const personPos = [];
  // detailed person: head, neck, torso, arms, legs, shoes
  addBox(personPos, -0.10, 1.05, -0.08, 0.10, 1.35, 0.08);  // head
  addBox(personPos, -0.04, 0.95, -0.04, 0.04, 1.05, 0.04);  // neck
  addBox(personPos, -0.16, 0.42, -0.12, 0.16, 0.95, 0.12);  // torso/shirt
  addBox(personPos, -0.14, 0.05, -0.12, 0.14, 0.42, 0.12);  // lower torso/kurta
  // left arm
  addBox(personPos, -0.06, 0.50, 0.12, 0.06, 0.95, 0.20);
  addBox(personPos, -0.05, 0.25, 0.13, 0.05, 0.50, 0.19);
  // right arm
  addBox(personPos, -0.06, 0.50, -0.20, 0.06, 0.95, -0.12);
  addBox(personPos, -0.05, 0.25, -0.19, 0.05, 0.50, -0.13);
  // left leg
  addBox(personPos, -0.06, 0, 0.02, 0.06, 0.42, 0.10);
  // right leg
  addBox(personPos, -0.06, 0, -0.10, 0.06, 0.42, -0.02);
  // shoes
  addBox(personPos, -0.07, 0, 0.02, 0.09, 0.05, 0.11);
  addBox(personPos, -0.07, 0, -0.11, 0.09, 0.05, -0.02);
  const personGeo = geoFrom(personPos);

  const sidewalkRoads = city.roads.filter(r =>
    (r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary' || r.t === 'tertiary') && r.pts.length >= 2
  );
  const pedestrians = [];
  // Shivajinagar Railway Station area — cluster NPCs here
  const STATION_X = 146.2, STATION_Z = 1402.9, STATION_R = 300;
  const stationRoads = sidewalkRoads.filter(r => {
    for (const p of r.pts) {
      if (Math.abs(p[0] - STATION_X) < STATION_R && Math.abs(p[1] - STATION_Z) < STATION_R) return true;
    }
    return false;
  });
  // Station area NPCs (dense crowd)
  const N_STATION = Math.min(60, stationRoads.length * 4);
  for (let i = 0; i < N_STATION; i++) {
    const r = stationRoads.length ? stationRoads[(Math.random() * stationRoads.length) | 0]
      : sidewalkRoads[(Math.random() * sidewalkRoads.length) | 0];
    const p = new Path(r.pts); if (p.total < 10) continue;
    const side = (Math.random() < 0.5 ? 1 : -1) * (r.w / 2 + 1 + Math.random() * 3);
    pedestrians.push({ p, d: Math.random() * p.total, v: (0.8 + Math.random() * 1.8) * (Math.random() < 0.5 ? 1 : -1), side });
  }
  // City-wide NPCs
  const N_PED = isFullCity ? Math.min(200, sidewalkRoads.length * 2) : Math.min(50, sidewalkRoads.length * 3);
  for (let i = 0; i < N_PED; i++) {
    const r = sidewalkRoads[(Math.random() * sidewalkRoads.length) | 0];
    const p = new Path(r.pts); if (p.total < 15) continue;
    const side = (Math.random() < 0.5 ? 1 : -1) * (r.w / 2 + 1.5 + Math.random() * 2);
    pedestrians.push({ p, d: Math.random() * p.total, v: (1.2 + Math.random() * 1.5) * (Math.random() < 0.5 ? 1 : -1), side });
  }
  const pedColors = [
    '#1a2a5a','#4a7aaa','#c04040','#40a060','#d0a040','#8060a0',
    '#e0a070','#5080b0','#d06080','#40b0a0','#e8dcc0','#2a6040',
    '#a03050','#e06020','#3060a0','#806030','#505080','#c08040'
  ];
  const pedMesh = new THREE.InstancedMesh(personGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.85 }), pedestrians.length);
  pedMesh.castShadow = true;
  pedestrians.forEach((_, i) => pedMesh.setColorAt(i, new THREE.Color(pedColors[(Math.random() * pedColors.length) | 0])));
  if (pedMesh.instanceColor) pedMesh.instanceColor.needsUpdate = true;
  scene.add(pedMesh);
  const pedS = new THREE.Vector3(1.1, 1.1, 1.1);
  updaters.push((dt) => {
    pedestrians.forEach((c, i) => {
      c.d += c.v * dt;
      const a = c.p.at(c.d);
      const nx = Math.sin(a.ang) * c.side, nz = -Math.cos(a.ang) * c.side;
      Q.setFromAxisAngle(UP, -a.ang + (c.v < 0 ? Math.PI : 0));
      M.compose(new THREE.Vector3(a.x + nx, 0, a.z + nz), Q, pedS);
      pedMesh.setMatrixAt(i, M);
    });
    pedMesh.instanceMatrix.needsUpdate = true;
  });

  // ---------------- PARKED BIKES/SCOOTERS ----------------
  const bikePos = [];
  addBox(bikePos, -0.8,0,-0.25, 0.8,0.7,0.25);   // frame
  addBox(bikePos, -0.4,0.7,-0.2, 0.5,1.05,0.2);   // seat+tank
  addBox(bikePos, 0.5,0.6,-0.15, 1.0,1.1,0.15);   // handlebar
  const bikeGeo = geoFrom(bikePos);

  const bikePositions = [];
  const bikeRoads = city.roads.filter(r => r.w >= 5 && r.pts.length >= 2);
  const N_BIKES = isFullCity ? Math.min(80, bikeRoads.length) : Math.min(30, bikeRoads.length);
  for (let i = 0; i < N_BIKES; i++) {
    const r = bikeRoads[(Math.random() * bikeRoads.length) | 0];
    const idx = (Math.random() * (r.pts.length - 1)) | 0;
    const [x1, z1] = r.pts[idx], [x2, z2] = r.pts[idx + 1] || r.pts[idx];
    const t = Math.random();
    const bx = x1 + (x2 - x1) * t, bz = z1 + (z2 - z1) * t;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const side = (Math.random() < 0.5 ? 1 : -1) * (r.w / 2 + 1.2);
    const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
    bikePositions.push({ x: bx + nx, z: bz + nz, ang: ang + (Math.random() - 0.5) * 0.6 });
  }
  const bikeColors = ['#1a1a1a', '#4a4a4a', '#8a2020', '#2050a0', '#a06020', '#606060'];
  const bikeMesh = new THREE.InstancedMesh(bikeGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.4 }), bikePositions.length);
  bikeMesh.castShadow = true;
  bikePositions.forEach((bp, i) => {
    Q.setFromAxisAngle(UP, -bp.ang);
    M.compose(new THREE.Vector3(bp.x, 0, bp.z), Q, S);
    bikeMesh.setMatrixAt(i, M);
    bikeMesh.setColorAt(i, new THREE.Color(bikeColors[(Math.random() * bikeColors.length) | 0]));
  });
  bikeMesh.instanceMatrix.needsUpdate = true;
  if (bikeMesh.instanceColor) bikeMesh.instanceColor.needsUpdate = true;
  scene.add(bikeMesh);

  // ---------------- AUTO-RICKSHAWS (parked) ----------------
  const autoPos = [];
  addBox(autoPos, -1.2,0,-0.75, 1.2,0.8,0.75);     // body
  addBox(autoPos, -0.8,0.8,-0.7, 1.0,1.6,0.7);     // roof/canopy
  addBox(autoPos, 1.0,0.3,-0.4, 1.5,0.9,0.4);      // front
  const autoGeo = geoFrom(autoPos);

  const autoPositions = [];
  const N_AUTOS = isFullCity ? Math.min(40, bikeRoads.length) : Math.min(15, bikeRoads.length);
  for (let i = 0; i < N_AUTOS; i++) {
    const r = bikeRoads[(Math.random() * bikeRoads.length) | 0];
    const idx = (Math.random() * (r.pts.length - 1)) | 0;
    const [x1, z1] = r.pts[idx], [x2, z2] = r.pts[idx + 1] || r.pts[idx];
    const t = Math.random();
    const bx = x1 + (x2 - x1) * t, bz = z1 + (z2 - z1) * t;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const side = (Math.random() < 0.5 ? 1 : -1) * (r.w / 2 + 2);
    const nx = Math.sin(ang) * side, nz = -Math.cos(ang) * side;
    autoPositions.push({ x: bx + nx, z: bz + nz, ang: ang + (Math.random() - 0.5) * 0.4 });
  }
  const autoMesh = new THREE.InstancedMesh(autoGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.15 }), autoPositions.length);
  autoMesh.castShadow = true;
  const autoColors = ['#e8c020','#20a040','#1a1a1a'];
  autoPositions.forEach((ap, i) => {
    Q.setFromAxisAngle(UP, -ap.ang);
    M.compose(new THREE.Vector3(ap.x, 0, ap.z), Q, S);
    autoMesh.setMatrixAt(i, M);
    autoMesh.setColorAt(i, new THREE.Color(autoColors[i % autoColors.length]));
  });
  autoMesh.instanceMatrix.needsUpdate = true;
  if (autoMesh.instanceColor) autoMesh.instanceColor.needsUpdate = true;
  scene.add(autoMesh);

  // ---------------- KITES ----------------
  const kites = [];
  for (let i=0;i<5;i++){
    const k = new THREE.Group();
    const dia = new THREE.Mesh(new THREE.PlaneGeometry(4,5),
      new THREE.MeshStandardMaterial({color:['#e0392e','#2e8be0','#e0c22e','#39b54a','#c24a9e'][i],
        side:THREE.DoubleSide, roughness:0.8}));
    dia.rotation.x = -0.5; k.add(dia);
    scene.add(k);
    kites.push({ k, x: cxm+(Math.random()-0.5)*400, z: czm+(Math.random()-0.5)*400,
      h: 55+Math.random()*45, ph: Math.random()*6.28 });
  }
  updaters.push((dt, el)=>{
    kites.forEach(kt=>{
      kt.k.position.set(kt.x+Math.sin(el*0.6+kt.ph)*12, kt.h+Math.sin(el*1.3+kt.ph)*6,
                        kt.z+Math.cos(el*0.5+kt.ph)*12);
      kt.k.rotation.y = el*0.4+kt.ph; kt.k.rotation.z = Math.sin(el+kt.ph)*0.3;
    });
  });

  return { update: (dt, el) => updaters.forEach(u => u(dt, el)) };
}
