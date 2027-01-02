import * as THREE from 'three';

// ---------- facade palettes ----------
const STYLES = [
  { wall: '#ddd0b8', frame: '#6b5b45', glass: '#a0c0d4', shop: '#c44830', sign: '#e8b020', roof: '#a09888' }, // cream residential
  { wall: '#c8cdd4', frame: '#4a5a68', glass: '#90b8d0', shop: '#2860a0', sign: '#f0e8d0', roof: '#909aa4' }, // blue-grey apartment
  { wall: '#d8a880', frame: '#7a4a32', glass: '#b0d0dc', shop: '#4a9040', sign: '#f0d040', roof: '#a89078' }, // terracotta
  { wall: '#f0eee4', frame: '#8a8a82', glass: '#c0d8e4', shop: '#d04a6a', sign: '#2870b0', roof: '#b8b4a8' }, // white modern
  { wall: '#90a4b8', frame: '#3f5160', glass: '#b0d8f0', shop: '#205080', sign: '#d8ecf8', roof: '#708090' }, // glass office
];
const FLOOR_H = 3.2, GROUND_H = 4.2, BAY_W = 4.0;

// ---------- canvas textures ----------
function texFloor(p) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = p.wall; g.fillRect(0, 0, S, S);
  // slab line (floor divider)
  g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 0, S, 4);
  // wall texture variation
  g.fillStyle = 'rgba(0,0,0,.03)';
  for (let y = 8; y < S; y += 12) g.fillRect(0, y, S, 1);
  // window frame (recessed)
  const m = 18, w = S - m * 2, h = S - 28;
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(m - 5, 14, w + 10, h + 6); // recess shadow
  g.fillStyle = p.frame; g.fillRect(m - 3, 16, w + 6, h + 2);
  // glass gradient
  const grd = g.createLinearGradient(0, 16, 0, 16 + h);
  grd.addColorStop(0, shade(p.glass, 1.2)); grd.addColorStop(0.5, shade(p.glass, 0.85)); grd.addColorStop(1, shade(p.glass, 0.6));
  g.fillStyle = grd; g.fillRect(m, 19, w, h - 4);
  // mullion (vertical divider)
  g.fillStyle = p.frame; g.fillRect(S / 2 - 1.5, 19, 3, h - 4);
  // horizontal mullion
  g.fillRect(m, 16 + h * 0.45, w, 2.5);
  // window sill
  g.fillStyle = shade(p.frame, 1.3); g.fillRect(m - 2, 16 + h - 2, w + 4, 4);
  return mkTex(c);
}
function texGround(p) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  // wall base
  g.fillStyle = p.wall; g.fillRect(0, 0, S, S);
  // pillar/column edges
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, 4, S); g.fillRect(S - 4, 0, 4, S);
  // signboard strip (colorful, full width)
  g.fillStyle = p.sign; g.fillRect(3, 8, S - 6, 20);
  // signboard border
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5;
  g.strokeRect(3, 8, S - 6, 20);
  // signboard text lines (simulate Hindi/English shop names)
  g.fillStyle = 'rgba(0,0,0,.55)';
  g.fillRect(12, 14, S * 0.5, 4);
  g.fillRect(12, 20, S * 0.35, 3);
  // small icon blocks on signboard
  g.fillStyle = 'rgba(255,255,255,.45)';
  g.fillRect(S - 26, 13, 8, 8);
  g.fillRect(S - 16, 13, 8, 8);
  // shutter / shop entrance (roller shutter look)
  g.fillStyle = p.shop; g.fillRect(6, 34, S - 12, S - 40);
  // shutter horizontal lines
  g.fillStyle = 'rgba(0,0,0,.12)';
  for (let y = 38; y < S - 8; y += 4) g.fillRect(6, y, S - 12, 1.5);
  // shutter handle
  g.fillStyle = 'rgba(255,255,255,.3)';
  g.fillRect(S / 2 - 6, S - 14, 12, 3);
  // bottom strip (pavement edge)
  g.fillStyle = 'rgba(80,70,60,.3)'; g.fillRect(0, S - 5, S, 5);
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

// Full-city mode: 100K+ simplified box buildings via InstancedMesh + procedural facade shader
function buildCityBuildings(scene, city) {
  const blds = city.buildings;
  const N = blds.length;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.1 });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',
        `#include <common>
        varying vec3 vWP;
        varying vec3 vLN;`)
      .replace('#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vLN = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',
        `#include <common>
        varying vec3 vWP;
        varying vec3 vLN;
        float _hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }`)
      .replace('#include <color_fragment>',
        `#include <color_fragment>
        float _ny = abs(vLN.y);
        if (_ny < 0.5) {
          float _fh = 3.2, _gh = 4.2;
          float _hc = abs(vLN.x) > 0.5 ? vWP.z : vWP.x;
          // per-building seed from instance color (unique per building)
          float _bSeed = _hash(vec2(diffuseColor.r * 100.0, diffuseColor.b * 100.0));
          // vary bay width per building (3.0 to 4.5)
          float _bw = 3.0 + _bSeed * 1.5;
          float _seed = _hash(floor(vec2(_hc/_bw, _bSeed * 10.0)));

          // per-building window frame color (6 styles)
          vec3 _frC;
          if (_bSeed < 0.16) _frC = vec3(0.10,0.36,0.52);      // teal
          else if (_bSeed < 0.33) _frC = vec3(0.35,0.22,0.12);  // wood brown
          else if (_bSeed < 0.50) _frC = vec3(0.15,0.15,0.15);  // dark grey
          else if (_bSeed < 0.66) _frC = vec3(0.20,0.40,0.20);  // green
          else if (_bSeed < 0.83) _frC = vec3(0.40,0.18,0.18);  // maroon
          else _frC = vec3(0.12,0.28,0.48);                      // navy

          vec3 _silC = mix(vec3(0.84,0.78,0.66), vec3(0.75,0.72,0.65), _bSeed);
          // per-building window size
          float _winL = 0.14 + _bSeed * 0.06;
          float _winR = 0.86 - _bSeed * 0.06;
          float _winT = 0.20 + _bSeed * 0.04;
          float _winB = 0.76 - _bSeed * 0.04;

          if (vWP.y < _gh) {
            float _wx = fract(_hc / _bw);
            float _yr = vWP.y / _gh;
            if (_wx < 0.04 || _wx > 0.96) {
              diffuseColor.rgb *= 0.65;
            } else if (_yr > 0.80) {
              // signboard with per-shop colors
              vec3 _sc;
              float _ss = _hash(floor(vec2(_hc/_bw, _bSeed * 5.0)));
              if (_ss < 0.14) _sc = vec3(0.16,0.30,0.55);
              else if (_ss < 0.28) _sc = vec3(0.55,0.18,0.10);
              else if (_ss < 0.42) _sc = vec3(0.12,0.42,0.22);
              else if (_ss < 0.56) _sc = vec3(0.50,0.33,0.12);
              else if (_ss < 0.70) _sc = vec3(0.45,0.12,0.30);
              else if (_ss < 0.85) _sc = vec3(0.60,0.50,0.10);
              else _sc = vec3(0.10,0.40,0.40);
              diffuseColor.rgb = _sc;
              float _tx = fract(_hc / 0.6);
              if (_tx > 0.08 && _tx < 0.92 && _yr > 0.85 && _yr < 0.93)
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.5);
              if (_yr > 0.97) diffuseColor.rgb *= 0.55;
            } else if (_yr > 0.04 && _yr < 0.78 && _wx > 0.06 && _wx < 0.94) {
              // shop shutter — varied colors
              float _shutSeed = _hash(floor(vec2(_hc/_bw, _bSeed * 3.0)));
              vec3 _shut;
              if (_shutSeed < 0.15) _shut = vec3(0.42,0.26,0.16);
              else if (_shutSeed < 0.30) _shut = vec3(0.28,0.40,0.52);
              else if (_shutSeed < 0.45) _shut = vec3(0.50,0.50,0.50);
              else if (_shutSeed < 0.60) _shut = vec3(0.32,0.48,0.32);
              else if (_shutSeed < 0.75) _shut = vec3(0.55,0.35,0.20);
              else if (_shutSeed < 0.90) _shut = vec3(0.25,0.35,0.45);
              else _shut = vec3(0.45,0.30,0.35);
              diffuseColor.rgb = _shut;
              float _sl = fract(vWP.y / 0.16);
              diffuseColor.rgb *= 0.86 + 0.14 * step(0.88, _sl);
              if (abs(_wx - 0.5) < 0.04 && abs(_yr - 0.10) < 0.02) diffuseColor.rgb = vec3(0.7);
            } else if (_yr <= 0.04) {
              diffuseColor.rgb *= 0.45;
            }
          } else {
            float _wy = fract((vWP.y - _gh) / _fh);
            float _wx = fract(_hc / _bw);
            // per-building style: balcony yes/no
            bool _hasBalcony = _bSeed > 0.35;
            // per-building style: window shape
            bool _tallWin = _bSeed > 0.6;

            if (_wy < 0.04) {
              diffuseColor.rgb = _silC * 0.80;
            } else if (_hasBalcony && _wy >= 0.04 && _wy < 0.14 && _wx > 0.10 && _wx < 0.90) {
              if (_wy < 0.07) {
                diffuseColor.rgb = _silC;
              } else {
                float _rb = fract(_hc / 0.28);
                diffuseColor.rgb = (_rb < 0.12 || _rb > 0.88) ? vec3(0.42) : mix(diffuseColor.rgb, vec3(0.55), 0.35);
              }
            } else if (_wx > _winL && _wx < _winR && _wy > _winT && _wy < _winB) {
              float _frW = _tallWin ? 0.055 : 0.045;
              bool _isFr = _wx < _winL + _frW || _wx > _winR - _frW || _wy < _winT + _frW || _wy > _winB - _frW;
              if (_isFr) {
                diffuseColor.rgb = _frC;
              } else {
                float _grd = (_wy - _winT) / (_winB - _winT);
                diffuseColor.rgb = mix(vec3(0.50,0.66,0.78), vec3(0.18,0.30,0.45), _grd);
                // mullions — vary count per building
                if (abs(_wx - (_winL+_winR)*0.5) < 0.014) diffuseColor.rgb = _frC;
                if (_tallWin && abs(_wy - (_winT+_winB)*0.5) < 0.014) diffuseColor.rgb = _frC;
                // cross mullion for non-tall windows
                if (!_tallWin) {
                  if (abs(_wy - _winT - (_winB-_winT)*0.38) < 0.012) diffuseColor.rgb = _frC;
                }
              }
            } else if (_wx > _winL - 0.02 && _wx < _winR + 0.02 && _wy >= _winB && _wy < _winB + 0.05) {
              diffuseColor.rgb = _silC;
            } else {
              // wall texture
              float _pt = fract(vWP.y / 0.35);
              diffuseColor.rgb *= 0.94 + 0.06 * step(0.93, _pt);
              // AC unit
              float _acS = _hash(floor(vec2(_hc/_bw, vWP.y/_fh)));
              if (_acS > 0.72 && _wx > 0.72 && _wx < 0.90 && _wy > 0.84 && _wy < 0.96)
                diffuseColor.rgb = vec3(0.58);
              // drain pipe
              if ((_wx < 0.03 || _wx > 0.97) && fract(vWP.y / 0.6) > 0.5)
                diffuseColor.rgb *= 0.70;
            }
          }
          // bay edge darkening
          float _edgeX = fract(_hc / _bw);
          if (_edgeX < 0.025 || _edgeX > 0.975) diffuseColor.rgb *= 0.75;
        } else if (vLN.y > 0.5) {
          diffuseColor.rgb *= 0.76;
          float _tankS = _hash(vec2(floor(vWP.x*0.05), floor(vWP.z*0.05)));
          if (_tankS > 0.72) {
            float _tcx = fract(vWP.x*0.12), _tcz = fract(vWP.z*0.12);
            if (_tcx > 0.3 && _tcx < 0.7 && _tcz > 0.3 && _tcz < 0.7)
              diffuseColor.rgb = vec3(0.10, 0.10, 0.14);
          }
        }`);
  };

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
    { lo: '#c07050', hi: '#8a4838' },
    { lo: '#d4c8a8', hi: '#b8a880' },
    { lo: '#a8b8a8', hi: '#708070' },
    { lo: '#c8b898', hi: '#a89878' },
    { lo: '#b8a0b0', hi: '#887080' },
  ];

  for (let i = 0; i < N; i++) {
    const b = blds[i];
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

  // ---- SHOP AWNINGS along major roads ----
  const awningCols = [0xd04030,0x2060c0,0x30a048,0xe0a020,0x9040a0,0xe06030,0x2090a0,0xc03060,0xe08820,0x40a0a0];
  const majorRds = city.roads.filter(r => (r.t==='trunk'||r.t==='primary'||r.t==='secondary') && r.pts.length>=2);
  const awPos = [], awCol = [];
  let awCount = 0;
  const rng = mulberry32(42);
  for (const rd of majorRds) {
    for (let i = 0; i < rd.pts.length - 1 && awCount < 3000; i++) {
      const [x1,z1] = rd.pts[i], [x2,z2] = rd.pts[i+1];
      const len = Math.hypot(x2-x1, z2-z1);
      if (len < 5) continue;
      const dx = (x2-x1)/len, dz = (z2-z1)/len;
      const nx = -dz, nz = dx;
      for (let t = 0; t < len && awCount < 3000; t += 4.5) {
        if (rng() > 0.35) continue;
        const side = rng() < 0.5 ? 1 : -1;
        const px = x1 + dx*t, pz = z1 + dz*t;
        const off = rd.w/2 + 0.5;
        const aw = 2.8, ah = 3.6, drop = 0.7;
        const bx = px + nx*side*off, bz = pz + nz*side*off;
        const ex = px + nx*side*(off+aw), ez = pz + nz*side*(off+aw);
        const bx2 = bx + dx*3.5, bz2 = bz + dz*3.5;
        const ex2 = ex + dx*3.5, ez2 = ez + dz*3.5;
        const c = new THREE.Color(awningCols[(rng()*awningCols.length)|0]);
        const P = [[bx,ah,bz],[bx2,ah,bz2],[ex2,ah-drop,ez2],[ex,ah-drop,ez]];
        for (const tri of [[0,1,2],[0,2,3]]) for (const j of tri) {
          awPos.push(P[j][0],P[j][1],P[j][2]);
          awCol.push(c.r,c.g,c.b);
        }
        const F = [[ex,ah-drop,ez],[ex2,ah-drop,ez2],[ex2,ah-drop-0.25,ez2],[ex,ah-drop-0.25,ez]];
        for (const tri of [[0,1,2],[0,2,3]]) for (const j of tri) {
          awPos.push(F[j][0],F[j][1],F[j][2]);
          awCol.push(c.r*0.75,c.g*0.75,c.b*0.75);
        }
        awCount++;
      }
    }
  }
  if (awPos.length) {
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(awPos, 3));
    ag.setAttribute('color', new THREE.Float32BufferAttribute(awCol, 3));
    ag.computeVertexNormals();
    const awMesh = new THREE.Mesh(ag, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.7, side: THREE.DoubleSide
    }));
    awMesh.castShadow = true; awMesh.receiveShadow = true;
    scene.add(awMesh);
  }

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

  // SHOP AWNINGS — colorful canopies extending from ground-floor shops
  const awningColors = ['#d04030','#2060c0','#30a048','#e0a020','#9040a0','#e06030','#2090a0','#c03060'];
  const awningPos = [], awningCol = [];
  for (const bd of city.buildings) {
    const f = bd.f; if (f.length < 3) continue;
    if (bd.h < 5 || rng() > 0.6) continue; // 60% of buildings get awnings
    for (let i = 0; i < f.length; i++) {
      const [x1, z1] = f[i], [x2, z2] = f[(i + 1) % f.length];
      const len = Math.hypot(x2 - x1, z2 - z1); if (len < 3) continue;
      if (rng() > 0.7) continue; // not every wall gets an awning
      const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
      const aw = 2.2 + rng() * 1.5; // awning depth
      const ah = GROUND_H - 0.3; // awning height (just below signboard)
      const drop = 0.6; // slight downward slope
      const col = new THREE.Color(awningColors[(rng() * awningColors.length) | 0]);
      // awning is a tilted quad extending outward from the wall
      const ax1 = x1 + nx * aw, az1 = z1 + nz * aw;
      const ax2 = x2 + nx * aw, az2 = z2 + nz * aw;
      // top face
      const P = [[x1, ah, z1], [x2, ah, z2], [ax2, ah - drop, az2], [ax1, ah - drop, az1]];
      for (const tri of [[0,1,2],[0,2,3]]) for (const j of tri) {
        awningPos.push(P[j][0], P[j][1], P[j][2]);
        awningCol.push(col.r, col.g, col.b);
      }
      // front edge (thin strip)
      const F = [[ax1, ah - drop, az1], [ax2, ah - drop, az2], [ax2, ah - drop - 0.3, az2], [ax1, ah - drop - 0.3, az1]];
      for (const tri of [[0,1,2],[0,2,3]]) for (const j of tri) {
        awningPos.push(F[j][0], F[j][1], F[j][2]);
        awningCol.push(col.r * 0.8, col.g * 0.8, col.b * 0.8);
      }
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
  // awnings
  if (awningPos.length) {
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(awningPos, 3));
    ag.setAttribute('color', new THREE.Float32BufferAttribute(awningCol, 3));
    ag.computeVertexNormals();
    const awnings = new THREE.Mesh(ag, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.75, side: THREE.DoubleSide
    }));
    awnings.castShadow = true; awnings.receiveShadow = true;
    grp.add(awnings);
  }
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
