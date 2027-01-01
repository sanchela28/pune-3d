import * as THREE from 'three';

export function createGroundTexture(city) {
  const SIZE = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');

  const b = city.meta.bounds;
  const isFullCity = !!city.meta.full_city;
  const pad = isFullCity ? 2000 : 400;
  const worldW = (b.maxx - b.minx) + pad * 2;
  const worldH = (b.maxz - b.minz) + pad * 2;
  const ox = (b.minx + b.maxx) / 2 - worldW / 2;
  const oz = (b.minz + b.maxz) / 2 - worldH / 2;

  function toX(wx) { return ((wx - ox) / worldW) * SIZE; }
  function toY(wz) { return ((wz - oz) / worldH) * SIZE; }

  // base: warm earthy Pune terrain
  g.fillStyle = '#8a7558';
  g.fillRect(0, 0, SIZE, SIZE);

  // subtle noise grain
  const imgData = g.getImageData(0, 0, SIZE, SIZE);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    px[i] += n;
    px[i + 1] += n;
    px[i + 2] += n;
  }
  g.putImageData(imgData, 0, 0);

  // residential/built blocks — slightly darker patches around buildings
  if (!isFullCity) {
    g.fillStyle = 'rgba(60, 48, 35, 0.25)';
    for (const bld of city.buildings) {
      if (!bld.f || bld.f.length < 3) continue;
      g.beginPath();
      bld.f.forEach(([x, z], i) => {
        const px = toX(x), py = toY(z);
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      });
      g.closePath();
      g.fill();
    }
  }

  // parks — green patches
  g.fillStyle = '#4a6e3a';
  for (const park of city.parks) {
    if (!park.pts || park.pts.length < 3) continue;
    g.beginPath();
    park.pts.forEach(([x, z], i) => {
      const cx = toX(x), cy = toY(z);
      i === 0 ? g.moveTo(cx, cy) : g.lineTo(cx, cy);
    });
    g.closePath();
    g.fill();
  }
  // softer park edges
  g.fillStyle = 'rgba(74, 110, 58, 0.3)';
  for (const park of city.parks) {
    if (!park.pts || park.pts.length < 3) continue;
    g.beginPath();
    park.pts.forEach(([x, z], i) => {
      const cx = toX(x), cy = toY(z);
      i === 0 ? g.moveTo(cx, cy) : g.lineTo(cx, cy);
    });
    g.closePath();
    g.lineWidth = 12;
    g.strokeStyle = 'rgba(74, 110, 58, 0.2)';
    g.stroke();
  }

  // water — blue patches
  g.fillStyle = '#2a5a7a';
  for (const w of city.water) {
    if (!w.pts || w.pts.length < 3) continue;
    g.beginPath();
    w.pts.forEach(([x, z], i) => {
      const cx = toX(x), cy = toY(z);
      i === 0 ? g.moveTo(cx, cy) : g.lineTo(cx, cy);
    });
    g.closePath();
    g.fill();
  }

  // roads — dark grey strips
  const roadTypes = {
    trunk: 5.5, primary: 4.5, secondary: 3.5, tertiary: 2.8,
    residential: 2.0, living_street: 1.8, unclassified: 1.6, service: 1.2,
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // road outlines (skip for full city — too many)
  if (!isFullCity) {
    g.strokeStyle = '#1a1a1a';
    for (const road of city.roads) {
      if (!road.pts || road.pts.length < 2) continue;
      const w = (roadTypes[road.t] || 1.5) * (SIZE / worldW) * 1.4;
      g.lineWidth = w;
      g.beginPath();
      road.pts.forEach(([x, z], i) => {
        const px = toX(x), py = toY(z);
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      });
      g.stroke();
    }
  }

  // road fill (only major roads for full city)
  g.strokeStyle = '#3d3d3d';
  const majorTypes = new Set(['motorway','trunk','primary','secondary','tertiary']);
  for (const road of city.roads) {
    if (!road.pts || road.pts.length < 2) continue;
    if (isFullCity && !majorTypes.has(road.t)) continue;
    const w = (roadTypes[road.t] || 1.5) * (SIZE / worldW);
    g.lineWidth = w;
    g.beginPath();
    road.pts.forEach(([x, z], i) => {
      const px = toX(x), py = toY(z);
      i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
    });
    g.stroke();
  }

  // runways (airport)
  if (city.runways) {
    g.strokeStyle = '#5a5e66';
    g.lineWidth = 8;
    for (const rw of city.runways) {
      if (!rw.pts || rw.pts.length < 2) continue;
      g.beginPath();
      rw.pts.forEach(([x, z], i) => {
        const px = toX(x), py = toY(z);
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      });
      g.stroke();
    }
  }

  // rail lines — brown dashed
  g.strokeStyle = '#5a4030';
  g.setLineDash([6, 4]);
  g.lineWidth = 2.5;
  for (const rail of city.rails) {
    if (!rail.pts || rail.pts.length < 2) continue;
    g.beginPath();
    rail.pts.forEach(([x, z], i) => {
      const cx = toX(x), cy = toY(z);
      i === 0 ? g.moveTo(cx, cy) : g.lineTo(cx, cy);
    });
    g.stroke();
  }
  g.setLineDash([]);

  // edge fade to darker around borders
  const edgeGrad = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.3, SIZE / 2, SIZE / 2, SIZE * 0.72);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(10,14,20,0.55)');
  g.fillStyle = edgeGrad;
  g.fillRect(0, 0, SIZE, SIZE);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipMapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}
