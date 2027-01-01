import * as THREE from 'three';

// WMO weather codes -> label + icon
function decode(code) {
  if (code === 0) return ['Clear', '☀️', 'clear'];
  if (code <= 2) return ['Partly cloudy', '⛅', 'cloud'];
  if (code === 3) return ['Overcast', '☁️', 'cloud'];
  if (code <= 48) return ['Foggy', '🌫️', 'fog'];
  if (code <= 67) return ['Rain', '🌧️', 'rain'];
  if (code <= 77) return ['Snow', '🌨️', 'rain'];
  if (code <= 82) return ['Rain showers', '🌦️', 'rain'];
  if (code <= 99) return ['Thunderstorm', '⛈️', 'rain'];
  return ['—', '🌡️', 'clear'];
}

// rain particle system over the scene (toggled on when wet)
function makeRain(scene, bounds) {
  const N = 4000;
  const pos = new Float32Array(N * 3);
  const w = (bounds.maxx - bounds.minx) + 400, d = (bounds.maxz - bounds.minz) + 400;
  const cx = (bounds.maxx + bounds.minx) / 2, cz = (bounds.maxz + bounds.minz) / 2;
  for (let i = 0; i < N; i++) {
    pos[i*3] = cx + (Math.random()-0.5)*w;
    pos[i*3+1] = Math.random()*220;
    pos[i*3+2] = cz + (Math.random()-0.5)*d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: '#aac4dd', size: 1.6, transparent: true, opacity: 0.55, depthWrite: false });
  const pts = new THREE.Points(g, m); pts.visible = false; scene.add(pts);
  return {
    mesh: pts,
    update(dt) {
      if (!pts.visible) return;
      const p = g.attributes.position.array;
      for (let i = 1; i < p.length; i += 3) { p[i] -= 160 * dt; if (p[i] < 0) p[i] = 220; }
      g.attributes.position.needsUpdate = true;
    },
  };
}

export function setupWeather(scene, city) {
  const rain = makeRain(scene, city.meta.bounds);

  // UI panel
  const el = document.createElement('div'); el.id = 'weather'; el.textContent = '🌡️ …';
  document.body.appendChild(el);

  async function refresh() {
    try {
      const [W, S, E, N] = city.meta.box;
      const lat = (S + N) / 2, lon = (W + E) / 2;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,weather_code,wind_speed_10m`;
      const r = await fetch(url); const j = await r.json();
      const cur = j.current || {};
      const [label, icon, kind] = decode(cur.weather_code ?? 0);
      el.textContent = `${icon} ${Math.round(cur.temperature_2m)}°C · ${label}`;
      el.title = `Baner, Pune · wind ${Math.round(cur.wind_speed_10m)} km/h · live (Open-Meteo)`;
      rain.mesh.visible = (kind === 'rain');
    } catch (e) {
      el.textContent = '🌡️ weather offline';
    }
  }
  refresh();
  setInterval(refresh, 10 * 60 * 1000); // every 10 min

  return { update: (dt) => rain.update(dt) };
}
