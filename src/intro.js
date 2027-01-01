import * as THREE from 'three';

export function playIntro(camera, controls, city, onComplete) {
  const b = city.meta.bounds;
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
  const span = Math.max(b.maxx - b.minx, b.maxz - b.minz);

  const duration = 5.0;
  const startPos = new THREE.Vector3(cx + span * 0.8, 650, cz + span * 1.1);
  const endPos = new THREE.Vector3(cx + 320, 360, cz + 480);
  const startTarget = new THREE.Vector3(cx, 0, cz);
  const endTarget = new THREE.Vector3(cx, 0, cz);

  // mid-waypoint for the sweep arc
  const midPos = new THREE.Vector3(cx - span * 0.3, 420, cz + span * 0.5);

  controls.enabled = false;

  // show intro overlay
  const overlay = document.getElementById('intro-overlay');
  if (overlay) {
    overlay.style.display = 'flex';
    overlay.style.opacity = '1';
  }

  camera.position.copy(startPos);
  controls.target.copy(startTarget);
  camera.lookAt(startTarget);

  let elapsed = 0;
  const clock = new THREE.Clock();
  clock.start();

  function ease(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function quadBezier(a, b, c, t) {
    const v = new THREE.Vector3();
    const mt = 1 - t;
    v.x = mt * mt * a.x + 2 * mt * t * b.x + t * t * c.x;
    v.y = mt * mt * a.y + 2 * mt * t * b.y + t * t * c.y;
    v.z = mt * mt * a.z + 2 * mt * t * b.z + t * t * c.z;
    return v;
  }

  function tick() {
    const dt = clock.getDelta();
    elapsed += dt;
    const t = Math.min(1, elapsed / duration);
    const e = ease(t);

    // camera follows a quadratic bezier: start → mid → end
    const pos = quadBezier(startPos, midPos, endPos, e);
    camera.position.copy(pos);

    // target stays at city center
    controls.target.lerpVectors(startTarget, endTarget, e);
    camera.lookAt(controls.target);

    // fade overlay out during last 40% of intro
    if (overlay && t > 0.6) {
      const fadeT = (t - 0.6) / 0.4;
      overlay.style.opacity = String(1 - fadeT);
    }

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      controls.enabled = true;
      if (overlay) {
        overlay.style.display = 'none';
      }
      if (onComplete) onComplete();
    }
  }

  requestAnimationFrame(tick);
}
