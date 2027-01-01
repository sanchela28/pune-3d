import * as THREE from 'three';

// A low-poly human avatar in Indian attire (white kurta + cream pajama).
// Faces +X (same heading convention as the cars). ~1.75 m tall.
export function createCharacter() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#c98a5e', roughness: 0.8 });
  const kurta = new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.9 });
  const pajama = new THREE.MeshStandardMaterial({ color: '#d9cdb0', roughness: 0.95 });
  const hair = new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 1 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 1 });

  const mk = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

  // torso (kurta) — shoulders across Z, facing +X
  const torso = mk(new THREE.BoxGeometry(0.34, 0.75, 0.6), kurta, 0, 1.12, 0);
  g.add(torso);
  // hips
  g.add(mk(new THREE.BoxGeometry(0.32, 0.18, 0.58), kurta, 0, 0.74, 0));

  // head + hair + neck
  g.add(mk(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 8), skin, 0, 1.56, 0));
  const head = mk(new THREE.BoxGeometry(0.26, 0.3, 0.26), skin, 0, 1.76, 0);
  g.add(head);
  g.add(mk(new THREE.BoxGeometry(0.28, 0.14, 0.28), hair, 0, 1.9, 0));
  g.add(mk(new THREE.BoxGeometry(0.28, 0.12, 0.12), hair, 0, 1.8, -0.1)); // back hair

  // limb factory: pivot group at joint, limb hangs down
  const limb = (jx, jy, jz, w, len, d, mat, footMat) => {
    const pivot = new THREE.Group(); pivot.position.set(jx, jy, jz);
    pivot.add(mk(new THREE.BoxGeometry(w, len, d), mat, 0, -len / 2, 0));
    if (footMat) pivot.add(mk(new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.12), footMat, 0, -len - 0.02, 0.04));
    g.add(pivot); return pivot;
  };

  // arms (kurta sleeves + skin forearm hint) at shoulders (±Z)
  const armL = limb(0, 1.46, 0.3, 0.13, 0.62, 0.15, kurta);
  const armR = limb(0, 1.46, -0.3, 0.13, 0.62, 0.15, kurta);
  // legs (pajama) + shoes, at hips (±Z)
  const legL = limb(0, 0.74, 0.15, 0.16, 0.72, 0.18, pajama, shoe);
  const legR = limb(0, 0.74, -0.15, 0.16, 0.72, 0.18, pajama, shoe);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });

  let phase = 0;
  function update(dt, moving, gait) {
    if (moving) {
      phase += dt * (6 + gait * 0.12);
      const s = Math.sin(phase), a = 0.7;
      legL.rotation.z = s * a; legR.rotation.z = -s * a;
      armL.rotation.z = -s * 0.55; armR.rotation.z = s * 0.55;
      g.position.y = Math.abs(Math.sin(phase)) * 0.04;
    } else {
      // ease to rest
      [legL, legR, armL, armR].forEach(l => (l.rotation.z *= 0.8));
      g.position.y *= 0.8;
    }
  }
  return { group: g, update };
}
