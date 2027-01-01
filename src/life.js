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
  const N_CARS = isFullCity ? Math.min(200, roads.length) : Math.min(70, roads.length * 2);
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

  // ---------------- TRAIN ----------------
  const rail = (city.rails||[]).map(r=>r.pts).filter(p=>p&&p.length>=2)
    .sort((a,b)=>b.length-a.length)[0];
  if (rail) {
    const p = new Path(rail);
    const carge = []; addBox(carge, -4,0,-1.3, 4,2.4,1.3); const tgeo = geoFrom(carge);
    const trainMesh = new THREE.InstancedMesh(tgeo,
      new THREE.MeshStandardMaterial({ color:'#3a4654', roughness:0.6, metalness:0.2 }), 5);
    trainMesh.castShadow = true; scene.add(trainMesh);
    const train = { d: 0, v: 14 };
    updaters.push((dt)=>{
      train.d += train.v*dt;
      for (let i=0;i<5;i++){ const a=p.at(train.d - i*9); Q.setFromAxisAngle(UP,-a.ang);
        M.compose(new THREE.Vector3(a.x,1.4,a.z),Q,S); trainMesh.setMatrixAt(i,M); }
      trainMesh.instanceMatrix.needsUpdate = true;
    });
  }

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
