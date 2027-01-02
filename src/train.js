import * as THREE from 'three';

// ===== Path class =====
class TrainPath {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      this.cum.push(this.cum[i - 1] + d);
    }
    this.total = this.cum[this.cum.length - 1] || 1;
  }
  at(dist) {
    let d = ((dist % this.total) + this.total) % this.total;
    let i = 1;
    while (i < this.cum.length && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i] || a;
    const seg = (this.cum[i] - this.cum[i - 1]) || 1;
    const t = (d - this.cum[i - 1]) / seg;
    return {
      x: a[0] + (b[0] - a[0]) * t,
      z: a[1] + (b[1] - a[1]) * t,
      ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
  }
}

// ===== Route builder =====
function dist2d(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
function pathLen(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
}

function buildRoutes(rails, pois) {
  if (!rails || !rails.length) return [];
  const segments = rails.map(r => [...r.pts]).filter(p => p && p.length >= 2);
  if (!segments.length) return [];

  const indexed = segments.map((pts, i) => ({ pts, i, len: pathLen(pts) }));
  indexed.sort((a, b) => b.len - a.len);
  const THRESH = 250;

  function chainFrom(seedIdx) {
    let chain = [...indexed[seedIdx].pts];
    const used = new Set([indexed[seedIdx].i]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const seg of indexed) {
        if (used.has(seg.i)) continue;
        const cs = chain[0], ce = chain[chain.length - 1];
        const ss = seg.pts[0], se = seg.pts[seg.pts.length - 1];
        const d1 = dist2d(ce, ss), d2 = dist2d(ce, se);
        const d3 = dist2d(cs, se), d4 = dist2d(cs, ss);
        const minD = Math.min(d1, d2, d3, d4);
        if (minD > THRESH) continue;
        if (d1 === minD) chain.push(...seg.pts.slice(1));
        else if (d2 === minD) chain.push(...[...seg.pts].reverse().slice(1));
        else if (d3 === minD) chain.unshift(...seg.pts.slice(0, -1));
        else chain.unshift(...[...seg.pts].reverse().slice(0, -1));
        used.add(seg.i);
        changed = true;
      }
    }
    return chain;
  }

  // seed from segment nearest to a major station (not just the longest segment)
  const stationPois = pois.filter(p => p.k === 'station');
  const seedNames = ['Shivajinagar', 'Pune Junction', 'Chinchwad', 'Hadapsar'];
  let bestSeedIdx = 0, bestSeedDist = Infinity;
  for (const name of seedNames) {
    const poi = stationPois.find(s => s.n === name);
    if (!poi) continue;
    for (let si = 0; si < indexed.length; si++) {
      if (indexed[si].len < 50) continue;
      for (const p of indexed[si].pts) {
        const d = Math.hypot(p[0] - poi.x, p[1] - poi.z);
        if (d < bestSeedDist) { bestSeedDist = d; bestSeedIdx = si; }
      }
      if (bestSeedDist < 30) break;
    }
    if (bestSeedDist < 30) break;
  }

  const mainRoute = chainFrom(bestSeedIdx);
  if (pathLen(mainRoute) < 800) return indexed.length ? [chainFrom(0)] : [];
  return [mainRoute];
}

// ===== Station finder =====
function findStations(path, pois) {
  const stPois = pois.filter(p => p.k === 'station');
  const raw = [];
  for (const poi of stPois) {
    let minDist = Infinity, bestD = 0;
    const step = 30;
    for (let d = 0; d < path.total; d += step) {
      const p = path.at(d);
      const dist = Math.hypot(poi.x - p.x, poi.z - p.z);
      if (dist < minDist) { minDist = dist; bestD = d; }
    }
    for (let d = Math.max(0, bestD - step); d < Math.min(path.total, bestD + step); d += 3) {
      const p = path.at(d);
      const dist = Math.hypot(poi.x - p.x, poi.z - p.z);
      if (dist < minDist) { minDist = dist; bestD = d; }
    }
    if (minDist < 400) raw.push({ name: poi.n, d: bestD, x: poi.x, z: poi.z });
  }
  raw.sort((a, b) => a.d - b.d);
  const out = [];
  for (const s of raw) {
    if (!out.length || Math.abs(s.d - out[out.length - 1].d) > 150) out.push(s);
  }
  return out;
}

// ===== Train definitions for Pune =====
const TRAIN_DEFS = [
  {
    name: 'Deccan Express',
    desc: 'Pune Junction to Chinchwad, the classic commuter',
    locoColor: '#2a4a7a', coachColor: '#1a6aaa', stripeColor: '#c8c8c0',
    noseColor: '#d4a030', route: 0,
  },
  {
    name: 'Pune Shatabdi',
    desc: 'Fast run along the main line, white and blue',
    locoColor: '#1a3a6a', coachColor: '#e8e8f0', stripeColor: '#1a4a8a',
    noseColor: '#c03030', route: 0,
  },
  {
    name: 'Deccan Queen',
    desc: 'The legendary Pune–Mumbai train since 1930',
    locoColor: '#8a2020', coachColor: '#c03030', stripeColor: '#e8d080',
    noseColor: '#e8c040', route: 0,
  },
  {
    name: 'Vande Bharat',
    desc: 'Semi-high speed, white and saffron livery',
    locoColor: '#e8e0d0', coachColor: '#e8e0d0', stripeColor: '#d06020',
    noseColor: '#d06020', route: 0,
  },
  {
    name: 'Maal Gaadi',
    desc: 'Heavy goods train through the Pune yards',
    locoColor: '#3a6a30', coachColor: '#5a3a20', stripeColor: '#8a7a60',
    noseColor: '#4a4a3a', route: 0, isGoods: true,
  },
];

// ===== CSS =====
function injectStyles() {
  if (document.getElementById('train-css')) return;
  const s = document.createElement('style');
  s.id = 'train-css';
  s.textContent = `
#train-chooser{position:fixed;inset:0;z-index:55;display:none;align-items:center;justify-content:center;
  background:rgba(0,0,0,.55);backdrop-filter:blur(4px);font-family:system-ui,sans-serif}
#train-chooser.show{display:flex}
.tc-panel{background:var(--panel,#3a1320);border-radius:18px;padding:24px 20px;width:min(420px,92vw);
  max-height:85vh;overflow-y:auto;box-shadow:0 12px 50px #000a}
.tc-title{font-size:22px;font-weight:800;color:var(--ink,#fff6e3);text-align:center;margin-bottom:16px}
.tc-train{cursor:pointer;background:#0f7a6a;border:none;border-radius:12px;padding:14px 18px;margin-bottom:10px;
  width:100%;text-align:left;transition:.15s;display:block}
.tc-train:hover{background:#12907c;transform:scale(1.01)}
.tc-train .tn{font-size:16px;font-weight:700;color:#fff}
.tc-train .td{font-size:12px;color:rgba(255,255,255,.75);margin-top:3px}
.tc-cancel{cursor:pointer;background:rgba(255,255,255,.1);border:none;border-radius:12px;padding:12px;
  width:100%;font-size:15px;font-weight:700;color:var(--ink,#fff6e3);margin-top:4px;transition:.15s}
.tc-cancel:hover{background:rgba(255,255,255,.2)}
#train-cab{position:fixed;inset:0;z-index:30;display:none;font-family:system-ui,sans-serif}
#train-cab.active{display:block}
.cab-pillar{position:absolute;top:0;height:100%;width:60px;
  background:linear-gradient(90deg,#8a7060,#b09880,#8a7060);border:2px solid #6a5a4a;z-index:1}
.cab-pillar-l{left:0;border-left:none}.cab-pillar-r{right:0;border-right:none}
.cab-crossbar{position:absolute;top:0;left:0;right:0;height:24px;
  background:linear-gradient(180deg,#8a7060,#b09880);border-bottom:2px solid #6a5a4a;z-index:1}
.cab-dash{position:absolute;bottom:0;left:0;right:0;height:42%;
  background:linear-gradient(180deg,#3a4a58 0%,#2a3442 30%,#1c2832 100%);
  border-top:3px solid #5a6a7a;
  display:flex;align-items:center;justify-content:center;gap:18px;padding:10px 80px;z-index:2}
.cab-station{position:absolute;top:38px;left:78px;z-index:3;pointer-events:auto;
  background:var(--panel,rgba(58,19,32,.92));backdrop-filter:blur(6px);
  border-radius:12px;padding:12px 16px;min-width:175px;box-shadow:0 4px 16px #0006}
.signal-dot{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:middle;
  box-shadow:0 0 8px currentColor}
.signal-dot.green{background:#40e040;color:#40e040}
.signal-dot.red{background:#e04040;color:#e04040}
.signal-dot.yellow{background:#e0c040;color:#e0c040}
.stn-name{font-size:15px;font-weight:700;color:var(--ink,#fff)}
.stn-dist{font-size:12px;color:var(--soft,#e8cfc0);margin-top:4px}
.stn-signal{font-size:11px;color:var(--soft,#e8cfc0);margin-top:2px}
.cab-gauge{text-align:center}.cab-gauge canvas{display:block;border-radius:50%}
.cab-gauge-label{font-size:10px;color:#8a9ab0;margin-top:2px}
.cab-display{background:#0a1018;border:2px solid #3a4a60;border-radius:8px;
  padding:10px 14px;min-width:145px;font-family:'Courier New',monospace}
.dd-line{font-size:11px;color:#40e040;line-height:1.7}.dd-val{color:#60ff60;font-weight:bold}
.cab-controls{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;gap:12px;z-index:3}
.cab-controls span{font-size:11px;color:#8aa0bf;display:flex;align-items:center;gap:4px}
.cab-controls kbd{display:inline-block;padding:2px 6px;border-radius:4px;
  background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);
  font-family:system-ui;font-size:10px;font-weight:700;color:#fff}
.cab-levers{display:flex;flex-direction:column;gap:8px;align-items:center}
.cab-lever{width:34px;height:95px;background:#0a1018;border:2px solid #3a4a60;border-radius:4px;
  position:relative;overflow:hidden}
.cab-lever-fill{position:absolute;bottom:0;left:0;right:0;transition:height .1s}
.cab-lever-fill.power{background:linear-gradient(0deg,#2a6a2a,#40e040)}
.cab-lever-fill.brake{background:linear-gradient(0deg,#6a2a2a,#e04040)}
.cab-lever-label{font-size:9px;color:#6a7a90;text-align:center;margin-top:2px}
.cab-top-btns{position:absolute;top:38px;right:78px;z-index:3;display:flex;gap:6px}
.cab-top-btns button{cursor:pointer;pointer-events:auto;font-size:12px;font-weight:700;
  color:var(--ink,#fff);padding:8px 14px;
  background:var(--panel,rgba(58,19,32,.85));backdrop-filter:blur(6px);
  border:none;border-radius:20px;box-shadow:0 2px 10px #0006}
.cab-top-btns button:hover{background:rgba(240,178,60,.3)}
#emergency-btn{position:absolute;bottom:50px;left:86px;z-index:3;cursor:pointer;pointer-events:auto;
  font-size:11px;font-weight:700;color:#fff;padding:8px 12px;
  background:#8a1a1a;border:2px solid #e03030;border-radius:8px}
#emergency-btn:hover{background:#c02020}
.cab-msg{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:4;
  background:var(--panel,rgba(58,19,32,.9));color:var(--ink,#fff);
  font-size:15px;font-weight:700;padding:12px 24px;border-radius:16px;
  box-shadow:0 4px 20px #000a;pointer-events:none;opacity:0;transition:opacity .3s}
.cab-msg.show{opacity:1}
@media(max-width:760px){
  .cab-pillar{width:24px}.cab-dash{height:36%;padding:5px 28px;gap:8px}
  .cab-station{left:32px;top:34px;min-width:120px;padding:8px 10px}.stn-name{font-size:12px}
  .cab-controls{gap:5px}.cab-controls span{font-size:9px}
  .cab-top-btns{right:32px}#emergency-btn{left:32px;bottom:38px}
  .tc-panel{padding:16px 12px}.tc-title{font-size:18px}
}`;
  document.head.appendChild(s);
}

// ===== Gauge =====
function drawGauge(ctx, w, h, value, maxVal, marks, unit) {
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 6;
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0e141e'; ctx.fill();
  ctx.strokeStyle = '#3a4a60'; ctx.lineWidth = 2; ctx.stroke();
  const startAng = (225 * Math.PI) / 180, sweep = (270 * Math.PI) / 180;
  for (const m of marks) {
    const ang = startAng - (m / maxVal) * sweep;
    const inner = r - 10, outer = r - 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy - Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy - Math.sin(ang) * outer);
    ctx.strokeStyle = m > maxVal * 0.85 ? '#e04040' : '#7a8a9a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#8a9ab0'; ctx.font = `${w < 110 ? 7 : 9}px system-ui`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(m), cx + Math.cos(ang) * (r - 19), cy - Math.sin(ang) * (r - 19));
  }
  for (let i = 0; i < 3; i++) {
    const s0 = [0, 0.6, 0.85][i], s1 = [0.6, 0.85, 1][i];
    ctx.beginPath(); ctx.arc(cx, cy, r - 1, startAng - s0 * sweep, startAng - s1 * sweep, true);
    ctx.strokeStyle = ['#2a8a2a', '#c0a020', '#c02020'][i]; ctx.lineWidth = 3; ctx.stroke();
  }
  const frac = Math.min(value, maxVal) / maxVal;
  const needleAng = startAng - frac * sweep;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-(needleAng - Math.PI / 2));
  ctx.beginPath(); ctx.moveTo(0, -r + 14); ctx.lineTo(-2.5, 8); ctx.lineTo(2.5, 8); ctx.closePath();
  ctx.fillStyle = '#e03030'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fillStyle = '#c0c8d0'; ctx.fill();
  ctx.fillStyle = '#40e040'; ctx.font = `bold ${w < 110 ? 11 : 14}px 'Courier New',monospace`;
  ctx.textAlign = 'center'; ctx.fillText(Math.round(value).toString(), cx, cy + r * 0.35);
  if (unit) { ctx.fillStyle = '#6a7a90'; ctx.font = `${w < 110 ? 7 : 9}px system-ui`; ctx.fillText(unit, cx, cy + r * 0.35 + (w < 110 ? 12 : 15)); }
}

// ===== Train chooser dialog =====
function createChooser(trains, onSelect) {
  const overlay = document.createElement('div');
  overlay.id = 'train-chooser';
  const panel = document.createElement('div');
  panel.className = 'tc-panel';
  const title = document.createElement('div');
  title.className = 'tc-title';
  title.textContent = 'Choose a train';
  panel.appendChild(title);

  for (let i = 0; i < trains.length; i++) {
    const t = trains[i];
    const btn = document.createElement('button');
    btn.className = 'tc-train';
    btn.innerHTML = `<div class="tn">${t.name}</div><div class="td">${t.desc}</div>`;
    btn.onclick = () => { overlay.classList.remove('show'); onSelect(i); };
    panel.appendChild(btn);
  }
  const cancel = document.createElement('button');
  cancel.className = 'tc-cancel';
  cancel.textContent = 'Cancel';
  cancel.onclick = () => { overlay.classList.remove('show'); onSelect(-1); };
  panel.appendChild(cancel);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  return overlay;
}

// ===== Dashboard UI =====
function createDashboard() {
  const cab = document.createElement('div');
  cab.id = 'train-cab';
  cab.innerHTML = `<div class="cab-pillar cab-pillar-l"></div><div class="cab-pillar cab-pillar-r"></div><div class="cab-crossbar"></div>`;

  const station = document.createElement('div');
  station.className = 'cab-station';
  station.innerHTML = `<div><span class="signal-dot green"></span><span class="stn-name">—</span></div><div class="stn-dist">—</div><div class="stn-signal">—</div>`;
  cab.appendChild(station);

  const msg = document.createElement('div');
  msg.className = 'cab-msg';
  cab.appendChild(msg);

  const dash = document.createElement('div');
  dash.className = 'cab-dash';

  const brakeG = document.createElement('div');
  brakeG.className = 'cab-gauge';
  const brakeC = document.createElement('canvas');
  brakeC.width = brakeC.height = 90;
  brakeG.appendChild(brakeC);
  const bl = document.createElement('div');
  bl.className = 'cab-gauge-label'; bl.textContent = 'Brake Cyl';
  brakeG.appendChild(bl); dash.appendChild(brakeG);

  const speedG = document.createElement('div');
  speedG.className = 'cab-gauge';
  const speedC = document.createElement('canvas');
  speedC.width = speedC.height = 140;
  speedG.appendChild(speedC);
  const sl = document.createElement('div');
  sl.className = 'cab-gauge-label'; sl.textContent = 'Speed';
  speedG.appendChild(sl); dash.appendChild(speedG);

  const display = document.createElement('div');
  display.className = 'cab-display';
  display.innerHTML = `<div class="dd-line">Route: <span class="dd-val dd-route">—</span></div><div class="dd-line">Next: <span class="dd-val dd-next">—</span></div><div class="dd-line">Dist: <span class="dd-val dd-dist">—</span></div><div class="dd-line">Signal: <span class="dd-val dd-signal">—</span></div>`;
  dash.appendChild(display);

  const levers = document.createElement('div');
  levers.className = 'cab-levers';
  levers.innerHTML = `<div><div class="cab-lever"><div class="cab-lever-fill power" id="train-pwr"></div></div><div class="cab-lever-label">Power</div></div><div><div class="cab-lever"><div class="cab-lever-fill brake" id="train-brk"></div></div><div class="cab-lever-label">Brake</div></div>`;
  dash.appendChild(levers);
  cab.appendChild(dash);

  const ctrls = document.createElement('div');
  ctrls.className = 'cab-controls';
  ctrls.innerHTML = '<span><kbd>W</kbd> Power</span><span><kbd>S</kbd> Brake</span><span><kbd>Space</kbd> Emergency</span><span><kbd>H</kbd> Horn</span><span><kbd>V</kbd> View</span>';
  cab.appendChild(ctrls);

  const emergBtn = document.createElement('div');
  emergBtn.id = 'emergency-btn';
  emergBtn.textContent = 'Emergency brake';
  cab.appendChild(emergBtn);

  const topBtns = document.createElement('div');
  topBtns.className = 'cab-top-btns';
  topBtns.innerHTML = '<button id="train-exit-btn">Exit</button><button id="train-skip-btn">Skip ahead</button><button id="train-view-btn">View</button>';
  cab.appendChild(topBtns);

  document.body.appendChild(cab);

  const speedCtx = speedC.getContext('2d');
  const brakeCtx = brakeC.getContext('2d');
  const speedMarks = [0, 20, 40, 60, 80, 100, 120, 140];
  const brakeMarks = [0, 2, 4, 6, 8, 10];

  return {
    el: cab, msg,
    show() { cab.classList.add('active'); },
    hide() { cab.classList.remove('active'); },
    emergBtn,
    exitBtn: topBtns.querySelector('#train-exit-btn'),
    skipBtn: topBtns.querySelector('#train-skip-btn'),
    viewBtn: topBtns.querySelector('#train-view-btn'),
    showMsg(text, dur) {
      msg.textContent = text; msg.classList.add('show');
      setTimeout(() => msg.classList.remove('show'), dur || 3000);
    },
    update(d) {
      drawGauge(speedCtx, 140, 140, d.speed, 140, speedMarks, 'km/h');
      drawGauge(brakeCtx, 90, 90, d.brakeLevel * 10, 10, brakeMarks, 'bar');
      const dot = station.querySelector('.signal-dot');
      dot.className = 'signal-dot ' + (d.signalColor || 'green');
      station.querySelector('.stn-name').textContent = d.nextStation || '—';
      station.querySelector('.stn-dist').textContent = d.distToStation > 0 ? `Stop in ${(d.distToStation / 1000).toFixed(1)} km` : 'At station';
      station.querySelector('.stn-signal').textContent = `${d.signalColor === 'green' ? 'Clear' : d.signalColor === 'yellow' ? 'Caution' : 'Stop'}, ${Math.round(d.distToStation)} m`;
      display.querySelector('.dd-route').textContent = d.routeName || '—';
      display.querySelector('.dd-next').textContent = d.nextStation || '—';
      display.querySelector('.dd-dist').textContent = d.distToStation > 0 ? `${(d.distToStation / 1000).toFixed(1)} km` : '0';
      display.querySelector('.dd-signal').textContent = `${Math.round(d.distToStation)} m ${d.signalColor}`;
      const pf = document.getElementById('train-pwr');
      const bf = document.getElementById('train-brk');
      if (pf) pf.style.height = `${(d.throttle / 8) * 100}%`;
      if (bf) bf.style.height = `${d.brakeLevel * 100}%`;
    },
  };
}

// ===== 3D Locomotive + coaches =====
function createLocomotive(scene, def) {
  const loco = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: def.locoColor, roughness: 0.6, metalness: 0.3 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#333', roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 3.2), bodyMat);
  body.position.y = 2.6; body.castShadow = true; loco.add(body);

  const cabMesh = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 3), bodyMat);
  cabMesh.position.set(-4, 5, 0); loco.add(cabMesh);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5),
    new THREE.MeshStandardMaterial({ color: '#8ab0d0', roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.7 }));
  glass.position.set(-1.51, 5.2, 0); glass.rotation.y = -Math.PI / 2; loco.add(glass);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 3),
    new THREE.MeshStandardMaterial({ color: def.noseColor, roughness: 0.5, metalness: 0.2 }));
  nose.position.set(8, 2, 0); loco.add(nose);

  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffe080' }));
  headlight.position.set(9, 3, 0); loco.add(headlight);

  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 12), wheelMat);
    w.rotation.x = Math.PI / 2; w.position.set(-5 + i * 4, 0.6, sz * 1.7); loco.add(w);
  }

  const pantoMat = new THREE.MeshStandardMaterial({ color: '#606060', metalness: 0.5 });
  const pb = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 1.5), pantoMat);
  pb.position.set(0, 4.5, 0); loco.add(pb);
  const pa = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), pantoMat);
  pa.position.set(0, 6, 0); loco.add(pa);
  const ph = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 0.1), pantoMat);
  ph.position.set(0, 7.5, 0); loco.add(ph);

  loco.visible = false;
  scene.add(loco);

  const numCoaches = def.isGoods ? 8 : 4;
  const coaches = [];
  const coachMat = new THREE.MeshStandardMaterial({ color: def.coachColor, roughness: 0.6, metalness: 0.2 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: def.stripeColor, roughness: 0.7 });
  for (let i = 0; i < numCoaches; i++) {
    const c = new THREE.Group();
    if (def.isGoods) {
      const cb = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 3.2), coachMat);
      cb.position.y = 3; cb.castShadow = true; c.add(cb);
    } else {
      const cb = new THREE.Mesh(new THREE.BoxGeometry(18, 3, 3.2), coachMat);
      cb.position.y = 2.6; cb.castShadow = true; c.add(cb);
      const st = new THREE.Mesh(new THREE.BoxGeometry(18.1, 0.8, 3.3), stripeMat);
      st.position.y = 3.2; c.add(st);
      for (let wx = -7; wx <= 7; wx += 2.8) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8),
          new THREE.MeshStandardMaterial({ color: '#8ab0d0', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.5 }));
        win.position.set(wx, 3, 1.61); c.add(win);
        const win2 = win.clone(); win2.position.z = -1.61; win2.rotation.y = Math.PI; c.add(win2);
      }
    }
    for (let j = 0; j < 4; j++) for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 10), wheelMat);
      w.rotation.x = Math.PI / 2; w.position.set(-6 + j * 4, 0.5, sz * 1.7); c.add(w);
    }
    c.visible = false;
    scene.add(c);
    coaches.push(c);
  }
  return { loco, coaches };
}

// ===== Signal posts + station platforms =====
function createSignalPosts(scene, stations, path) {
  const signals = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: '#4a4a4a', metalness: 0.3 });

  for (const stn of stations) {
    const sigD = stn.d - 200;
    if (sigD < 0) continue;
    const pos = path.at(sigD);
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 8), poleMat);
    pole.position.y = 3; g.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 0.4),
      new THREE.MeshStandardMaterial({ color: '#2a2a2a' }));
    head.position.y = 6.2; g.add(head);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#40e040' }));
    gl.position.set(0, 6.5, 0.25); g.add(gl);
    const rl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#401010' }));
    rl.position.set(0, 5.9, 0.25); g.add(rl);
    const yl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#403010' }));
    yl.position.set(0, 6.2, 0.25); g.add(yl);

    const perpX = Math.sin(pos.ang) * 5;
    const perpZ = -Math.cos(pos.ang) * 5;
    g.position.set(pos.x + perpX, 0, pos.z + perpZ);
    g.rotation.y = -pos.ang;
    scene.add(g);
    signals.push({ group: g, greenLight: gl, redLight: rl, yellowLight: yl, stationD: stn.d });
  }

  // station platforms with shelter roof and yellow line
  for (const stn of stations) {
    const pos = path.at(stn.d);
    const perpX = Math.sin(pos.ang) * 5.5;
    const perpZ = -Math.cos(pos.ang) * 5.5;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(60, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: '#8a8578', roughness: 0.9 }));
    plat.position.set(pos.x + perpX, 0.6, pos.z + perpZ);
    plat.rotation.y = -pos.ang; plat.receiveShadow = true;
    scene.add(plat);
    // yellow safety line
    const yLine = new THREE.Mesh(new THREE.BoxGeometry(60, 0.05, 0.4),
      new THREE.MeshBasicMaterial({ color: '#e0c020' }));
    yLine.position.set(pos.x + perpX * 0.6, 1.25, pos.z + perpZ * 0.6);
    yLine.rotation.y = -pos.ang;
    scene.add(yLine);
    // shelter roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(30, 0.15, 5),
      new THREE.MeshStandardMaterial({ color: '#6a6a6a', metalness: 0.3 }));
    roof.position.set(pos.x + perpX, 4.5, pos.z + perpZ);
    roof.rotation.y = -pos.ang; roof.castShadow = true;
    scene.add(roof);
    // shelter pillars
    for (let p = -12; p <= 12; p += 8) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.3, 6), poleMat);
      const offX = pos.x + perpX + Math.cos(pos.ang) * p;
      const offZ = pos.z + perpZ + Math.sin(pos.ang) * p;
      pillar.position.set(offX, 3, offZ);
      scene.add(pillar);
    }
    // station name board
    const boardMat = new THREE.MeshStandardMaterial({ color: '#1a4a8a' });
    const board = new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 0.1), boardMat);
    board.position.set(pos.x + perpX * 1.15, 3.5, pos.z + perpZ * 1.15);
    board.rotation.y = -pos.ang;
    scene.add(board);
  }

  // OHE poles every ~80m
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.14, 8, 6);
  const armGeo = new THREE.BoxGeometry(4, 0.12, 0.12);
  const wireGeo = new THREE.BoxGeometry(0.03, 0.03, 12);
  const oheCount = Math.min(500, Math.floor(path.total / 80));
  for (let i = 0; i < oheCount; i++) {
    const d = (i / oheCount) * path.total;
    const p = path.at(d);
    const side = (i % 2 === 0 ? 1 : -1) * 4;
    const px = Math.sin(p.ang) * side, pz = -Math.cos(p.ang) * side;
    const pg = new THREE.Mesh(poleGeo, poleMat);
    pg.position.set(p.x + px, 4, p.z + pz);
    scene.add(pg);
    const ag = new THREE.Mesh(armGeo, poleMat);
    ag.position.set(p.x + px, 8, p.z + pz);
    ag.rotation.y = -p.ang;
    scene.add(ag);
    // overhead wire
    const wire = new THREE.Mesh(wireGeo, new THREE.MeshBasicMaterial({ color: '#4a4a4a' }));
    wire.position.set(p.x, 7.8, p.z);
    wire.rotation.y = -p.ang;
    scene.add(wire);
  }

  return signals;
}

// ===== Train sounds =====
function createTrainSounds() {
  let ctx = null, master = null, engineNodes = null, clackTimer = 0;

  function init() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5;
      master.connect(ctx.destination);
      const size = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < size; i++) { data[i] = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; last = data[i]; data[i] *= 3.5; }
      const noise = ctx.createBufferSource();
      noise.buffer = buf; noise.loop = true;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass'; lpf.frequency.value = 120; lpf.Q.value = 1;
      const engGain = ctx.createGain(); engGain.gain.value = 0;
      noise.connect(lpf); lpf.connect(engGain); engGain.connect(master);
      noise.start();
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth'; osc.frequency.value = 30;
      const oscGain = ctx.createGain(); oscGain.gain.value = 0;
      osc.connect(oscGain); oscGain.connect(master); osc.start();
      engineNodes = { lpf, engGain, osc, oscGain };
      return true;
    } catch { return false; }
  }

  function playHorn() {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const freq of [420, 560]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.12, now + 0.05);
      g.gain.setValueAtTime(0.12, now + 1.2); g.gain.linearRampToValueAtTime(0, now + 1.5);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200;
      o.connect(f); f.connect(g); g.connect(master);
      o.start(now); o.stop(now + 1.6);
    }
  }

  function playClack() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const sz = ctx.sampleRate * 0.07;
    const b = ctx.createBuffer(1, sz, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < sz; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sz * 0.12));
    const src = ctx.createBufferSource(); src.buffer = b;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 350 + Math.random() * 250; bp.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0.05;
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(now); src.stop(now + 0.07);
  }

  function update(dt, speed) {
    if (!engineNodes) return;
    const s = Math.abs(speed);
    engineNodes.engGain.gain.value = 0.03 + Math.min(0.1, s * 0.003);
    engineNodes.lpf.frequency.value = 120 + s * 5;
    engineNodes.oscGain.gain.value = 0.015 + Math.min(0.04, s * 0.0015);
    engineNodes.osc.frequency.value = 30 + s * 0.8;
    if (s > 2) { clackTimer -= dt; if (clackTimer <= 0) { playClack(); clackTimer = Math.max(0.12, 1.4 / (s * 0.1)); } }
  }

  function stop() {
    if (engineNodes) { engineNodes.engGain.gain.value = 0; engineNodes.oscGain.gain.value = 0; }
    clackTimer = 0;
  }

  return { init, playHorn, update, stop };
}

// ===== Main export =====
export function createTrainSimulator(scene, city, camera, controls) {
  const routeChains = buildRoutes(city.rails, city.pois);
  if (!routeChains.length) return null;

  // assign each train def a valid route index
  const trainDefs = TRAIN_DEFS.map(d => ({
    ...d,
    route: Math.min(d.route, routeChains.length - 1),
  }));

  // build paths and stations per route
  const paths = routeChains.map(chain => new TrainPath(chain));
  const stationsPerRoute = paths.map(p => findStations(p, city.pois));

  // update train descriptions with station count
  for (const td of trainDefs) {
    const stns = stationsPerRoute[td.route];
    if (stns.length >= 2) {
      td.desc += `, ${stns.length} stations`;
    }
  }

  injectStyles();
  const dashboard = createDashboard();
  const sounds = createTrainSounds();

  let currentLoco = null;
  let active = false, dist = 0, speed = 0, throttle = 0, brakeLevel = 0, emergency = false;
  let viewMode = 'cab', lastHornTime = 0;
  let currentPath = null, currentStations = [], currentSignals = [];
  let currentTrainDef = null;
  let signalsGroup = null;

  const MAX_SPEED = 33.3;
  const NOTCH_ACCEL = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.96];
  const BRAKE_DECEL = 1.5;
  const EMERGENCY_DECEL = 3.5;
  const COAST_DECEL = 0.06;

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let camInit = false;

  // build signals and platforms for each route (once)
  const signalsByRoute = paths.map((p, i) => createSignalPosts(scene, stationsPerRoute[i], p));

  function onKeyDown(e) {
    if (!active) return;
    const k = e.key.toLowerCase();
    if (k === 'w') { throttle = Math.min(8, throttle + 1); brakeLevel = 0; emergency = false; }
    if (k === 's') { throttle = 0; brakeLevel = Math.min(1, brakeLevel + 0.12); }
    if (k === ' ') { e.preventDefault(); emergency = true; throttle = 0; }
    if (k === 'h') {
      const now = performance.now();
      if (now - lastHornTime > 2000) { sounds.playHorn(); lastHornTime = now; }
    }
    if (k === 'v') viewMode = viewMode === 'cab' ? 'chase' : 'cab';
    if (k === 'escape') exitTrain();
  }
  function onKeyUp(e) {
    if (!active) return;
    if (e.key.toLowerCase() === 's') brakeLevel = Math.max(0, brakeLevel - 0.04);
  }

  dashboard.emergBtn.addEventListener('click', () => { if (active) { emergency = true; throttle = 0; } });
  dashboard.exitBtn.addEventListener('click', () => { if (active) exitTrain(); });
  dashboard.skipBtn.addEventListener('click', () => {
    if (!active || !currentStations.length) return;
    for (const s of currentStations) { if (s.d > dist + 100) { dist = Math.max(0, s.d - 300); speed = 15; return; } }
    dist = Math.max(0, currentStations[0].d - 300); speed = 15;
  });
  dashboard.viewBtn.addEventListener('click', () => { if (active) viewMode = viewMode === 'cab' ? 'chase' : 'cab'; });

  // create chooser
  const chooser = createChooser(trainDefs, (idx) => {
    if (idx < 0) return;
    startTrain(idx);
  });

  function showChooser() {
    chooser.classList.add('show');
  }

  function startTrain(idx) {
    const def = trainDefs[idx];
    currentTrainDef = def;
    currentPath = paths[def.route];
    currentStations = stationsPerRoute[def.route];
    currentSignals = signalsByRoute[def.route];

    // remove old loco if any
    if (currentLoco) {
      scene.remove(currentLoco.loco);
      currentLoco.coaches.forEach(c => scene.remove(c));
    }
    currentLoco = createLocomotive(scene, def);

    active = true;
    controls.enabled = false;
    dashboard.show();
    currentLoco.loco.visible = true;
    currentLoco.coaches.forEach(c => (c.visible = true));
    sounds.init();
    if (currentStations.length) dist = currentStations[0].d;
    else dist = 0;
    speed = 0; throttle = 0; brakeLevel = 0; emergency = false;
    viewMode = 'cab'; camInit = false;
    addEventListener('keydown', onKeyDown);
    addEventListener('keyup', onKeyUp);

    dashboard.showMsg(`Signal is green. Hold W to go.`, 4000);
  }

  function enterTrain() {
    showChooser();
  }

  function exitTrain() {
    active = false;
    controls.enabled = true;
    dashboard.hide();
    if (currentLoco) {
      currentLoco.loco.visible = false;
      currentLoco.coaches.forEach(c => (c.visible = false));
    }
    sounds.stop();
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
  }

  function update(dt) {
    if (!active || !currentPath || !currentLoco) return;

    let accel = 0;
    if (throttle > 0 && speed < MAX_SPEED) accel = NOTCH_ACCEL[throttle];
    if (brakeLevel > 0) accel -= BRAKE_DECEL * brakeLevel;
    if (emergency) accel = -EMERGENCY_DECEL;
    if (throttle === 0 && brakeLevel === 0 && !emergency && speed > 0) accel = -COAST_DECEL;
    speed = Math.max(0, speed + accel * dt);
    dist += speed * dt;
    if (dist > currentPath.total) dist -= currentPath.total;

    const pos = currentPath.at(dist);
    currentLoco.loco.position.set(pos.x, 0, pos.z);
    currentLoco.loco.rotation.y = -pos.ang;
    const coachGap = currentTrainDef.isGoods ? 16 : 20;
    for (let i = 0; i < currentLoco.coaches.length; i++) {
      const cp = currentPath.at(dist - (i + 1) * coachGap);
      currentLoco.coaches[i].position.set(cp.x, 0, cp.z);
      currentLoco.coaches[i].rotation.y = -cp.ang;
    }

    const wantPos = new THREE.Vector3();
    const wantTarget = new THREE.Vector3();
    if (viewMode === 'cab') {
      wantPos.set(pos.x + Math.cos(pos.ang) * 6, 4.5, pos.z + Math.sin(pos.ang) * 6);
      wantTarget.set(pos.x + Math.cos(pos.ang) * 80, 3.5, pos.z + Math.sin(pos.ang) * 80);
    } else {
      wantPos.set(pos.x - Math.cos(pos.ang) * 28, 14, pos.z - Math.sin(pos.ang) * 28);
      wantTarget.set(pos.x, 3, pos.z);
    }

    if (!camInit) { camPos.copy(wantPos); camTarget.copy(wantTarget); camInit = true; }
    const lf = Math.min(1, 5 * dt);
    camPos.lerp(wantPos, lf);
    camTarget.lerp(wantTarget, lf);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    let nextStation = null, distToStation = 0;
    for (const s of currentStations) {
      if (s.d > dist) { nextStation = s; distToStation = s.d - dist; break; }
    }
    if (!nextStation && currentStations.length) {
      nextStation = currentStations[0];
      distToStation = (currentPath.total - dist) + currentStations[0].d;
    }

    let signalColor = 'green';
    if (distToStation < 300) signalColor = 'yellow';
    if (distToStation < 80) signalColor = 'red';

    for (const sig of currentSignals) {
      const dd = sig.stationD - dist;
      const wrap = dd < 0 ? dd + currentPath.total : dd;
      sig.greenLight.material.color.set(wrap > 300 ? '#40e040' : '#104010');
      sig.yellowLight.material.color.set(wrap <= 300 && wrap > 80 ? '#e0c040' : '#403010');
      sig.redLight.material.color.set(wrap <= 80 ? '#e04040' : '#401010');
    }

    sounds.update(dt, speed);

    dashboard.update({
      speed: speed * 3.6,
      throttle,
      brakeLevel,
      emergency,
      routeName: currentTrainDef.name,
      nextStation: nextStation ? nextStation.name : '',
      distToStation,
      signalColor,
    });
  }

  return { enter: enterTrain, exit: exitTrain, update, get active() { return active; } };
}
