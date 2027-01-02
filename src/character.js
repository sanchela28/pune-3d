import * as THREE from 'three';

export function createCharacter() {
  const g = new THREE.Group();

  const skin = new THREE.MeshStandardMaterial({ color: '#b07040', roughness: 0.7 });
  const jacket = new THREE.MeshStandardMaterial({ color: '#1a2a5a', roughness: 0.75 });
  const jacketInner = new THREE.MeshStandardMaterial({ color: '#142050', roughness: 0.8 });
  const kurta = new THREE.MeshStandardMaterial({ color: '#f0ece4', roughness: 0.85 });
  const pajama = new THREE.MeshStandardMaterial({ color: '#eae6de', roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 1 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.6 });
  const eyeWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyePupil = new THREE.MeshBasicMaterial({ color: '#1a1008' });
  const beardMat = new THREE.MeshStandardMaterial({ color: '#151510', roughness: 1 });
  const buttonMat = new THREE.MeshStandardMaterial({ color: '#c0a040', roughness: 0.4, metalness: 0.3 });

  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };

  // ---- HEAD ----
  const head = mk(new THREE.SphereGeometry(0.17, 14, 12), skin, 0, 1.80, 0);
  g.add(head);

  // ears
  g.add(mk(new THREE.SphereGeometry(0.04, 6, 5), skin, -0.02, 1.78, 0.17));
  g.add(mk(new THREE.SphereGeometry(0.04, 6, 5), skin, -0.02, 1.78, -0.17));

  // nose
  g.add(mk(new THREE.SphereGeometry(0.03, 6, 5), skin, 0.15, 1.78, 0));

  // eyes
  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 6);
  const pupilGeo = new THREE.SphereGeometry(0.018, 6, 5);
  g.add(mk(eyeGeo, eyeWhite, 0.13, 1.82, 0.065));
  g.add(mk(eyeGeo, eyeWhite, 0.13, 1.82, -0.065));
  g.add(mk(pupilGeo, eyePupil, 0.155, 1.82, 0.065));
  g.add(mk(pupilGeo, eyePupil, 0.155, 1.82, -0.065));

  // eyebrows
  const browGeo = new THREE.BoxGeometry(0.055, 0.018, 0.035);
  g.add(mk(browGeo, hairMat, 0.13, 1.855, 0.065));
  g.add(mk(browGeo, hairMat, 0.13, 1.855, -0.065));

  // hair - thick on top, sides
  g.add(mk(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, 0, 1.82, 0));
  g.add(mk(new THREE.BoxGeometry(0.10, 0.12, 0.36), hairMat, -0.06, 1.84, 0));
  g.add(mk(new THREE.BoxGeometry(0.12, 0.14, 0.28), hairMat, -0.10, 1.78, 0));

  // beard / stubble
  const beardGeo = new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.35);
  const beard = mk(beardGeo, beardMat, 0.02, 1.76, 0);
  beard.rotation.y = -Math.PI / 2;
  g.add(beard);

  // mouth line
  g.add(mk(new THREE.BoxGeometry(0.02, 0.008, 0.05), beardMat, 0.15, 1.74, 0));

  // neck
  g.add(mk(new THREE.CylinderGeometry(0.07, 0.09, 0.10, 8), skin, 0, 1.59, 0));

  // ---- TORSO — white kurta base ----
  const torso = mk(new THREE.BoxGeometry(0.28, 0.44, 0.50), kurta, 0, 1.30, 0);
  g.add(torso);
  // lower kurta extending below jacket
  g.add(mk(new THREE.BoxGeometry(0.24, 0.20, 0.48), kurta, 0, 0.98, 0));

  // ---- NEHRU JACKET (sleeveless vest over kurta) ----
  // front panels
  g.add(mk(new THREE.BoxGeometry(0.06, 0.40, 0.22), jacket, 0.14, 1.32, 0.12));
  g.add(mk(new THREE.BoxGeometry(0.06, 0.40, 0.22), jacket, 0.14, 1.32, -0.12));
  // back panel
  g.add(mk(new THREE.BoxGeometry(0.06, 0.42, 0.48), jacket, -0.14, 1.31, 0));
  // side panels
  g.add(mk(new THREE.BoxGeometry(0.24, 0.40, 0.06), jacket, 0, 1.32, 0.25));
  g.add(mk(new THREE.BoxGeometry(0.24, 0.40, 0.06), jacket, 0, 1.32, -0.25));
  // lower jacket panels
  g.add(mk(new THREE.BoxGeometry(0.06, 0.18, 0.22), jacket, 0.14, 1.01, 0.12));
  g.add(mk(new THREE.BoxGeometry(0.06, 0.18, 0.22), jacket, 0.14, 1.01, -0.12));
  g.add(mk(new THREE.BoxGeometry(0.06, 0.20, 0.48), jacket, -0.14, 1.00, 0));
  g.add(mk(new THREE.BoxGeometry(0.24, 0.18, 0.06), jacket, 0, 1.01, 0.25));
  g.add(mk(new THREE.BoxGeometry(0.24, 0.18, 0.06), jacket, 0, 1.01, -0.25));

  // mandarin/nehru collar
  const collarL = mk(new THREE.BoxGeometry(0.04, 0.07, 0.10), jacket, 0.14, 1.56, 0.06);
  const collarR = mk(new THREE.BoxGeometry(0.04, 0.07, 0.10), jacket, 0.14, 1.56, -0.06);
  g.add(collarL, collarR);
  // collar back
  g.add(mk(new THREE.BoxGeometry(0.04, 0.06, 0.18), jacket, -0.12, 1.55, 0));

  // jacket front opening - V-neck line
  g.add(mk(new THREE.BoxGeometry(0.02, 0.38, 0.02), jacketInner, 0.16, 1.32, 0.02));
  g.add(mk(new THREE.BoxGeometry(0.02, 0.38, 0.02), jacketInner, 0.16, 1.32, -0.02));

  // gold buttons down the front
  for (let i = 0; i < 5; i++) {
    g.add(mk(new THREE.SphereGeometry(0.012, 6, 4), buttonMat, 0.17, 1.48 - i * 0.08, 0));
  }

  // jacket pocket flaps
  g.add(mk(new THREE.BoxGeometry(0.02, 0.025, 0.08), jacketInner, 0.16, 1.18, 0.10));
  g.add(mk(new THREE.BoxGeometry(0.02, 0.025, 0.08), jacketInner, 0.16, 1.18, -0.10));

  // ---- SHOULDERS ----
  g.add(mk(new THREE.SphereGeometry(0.08, 8, 6), kurta, 0, 1.50, 0.26));
  g.add(mk(new THREE.SphereGeometry(0.08, 8, 6), kurta, 0, 1.50, -0.26));

  // ---- LIMBS ----
  const limb = (jx, jy, jz, upperLen, lowerLen, upperW, lowerW, upperMat, lowerMat, footMat) => {
    const pivot = new THREE.Group();
    pivot.position.set(jx, jy, jz);
    const upper = mk(new THREE.CylinderGeometry(upperW, upperW * 0.9, upperLen, 8), upperMat, 0, -upperLen / 2, 0);
    pivot.add(upper);
    const lower = mk(new THREE.CylinderGeometry(lowerW, lowerW * 0.85, lowerLen, 8), lowerMat, 0, -upperLen - lowerLen / 2, 0);
    pivot.add(lower);
    if (footMat) {
      const foot = mk(new THREE.BoxGeometry(lowerW * 2.5, 0.06, lowerW * 3.5), footMat, 0.02, -upperLen - lowerLen - 0.01, 0);
      pivot.add(foot);
    }
    g.add(pivot);
    return pivot;
  };

  // arms: full white kurta sleeves + skin hands
  const armL = limb(0, 1.50, 0.28, 0.30, 0.26, 0.055, 0.045, kurta, kurta, null);
  const armR = limb(0, 1.50, -0.28, 0.30, 0.26, 0.055, 0.045, kurta, kurta, null);
  // wrist cuffs
  armL.add(mk(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 8), kurta, 0, -0.53, 0));
  armR.add(mk(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 8), kurta, 0, -0.53, 0));
  // hands
  armL.add(mk(new THREE.SphereGeometry(0.04, 6, 5), skin, 0, -0.60, 0));
  armR.add(mk(new THREE.SphereGeometry(0.04, 6, 5), skin, 0, -0.60, 0));

  // legs: white churidar pajama + white shoes
  const legL = limb(0, 0.88, 0.12, 0.40, 0.40, 0.068, 0.052, pajama, pajama, shoeMat);
  const legR = limb(0, 0.88, -0.12, 0.40, 0.40, 0.068, 0.052, pajama, pajama, shoeMat);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });

  let phase = 0;
  function update(dt, moving, gait) {
    if (moving) {
      const speed = 5.5 + gait * 0.08;
      phase += dt * speed;
      const s = Math.sin(phase);
      const swing = 0.55;
      legL.rotation.z = s * swing;
      legR.rotation.z = -s * swing;
      armL.rotation.z = -s * 0.4;
      armR.rotation.z = s * 0.4;
      torso.rotation.z = -0.04;
      g.position.y = Math.abs(Math.sin(phase * 2)) * 0.025;
    } else {
      legL.rotation.z *= 0.85;
      legR.rotation.z *= 0.85;
      armL.rotation.z *= 0.85;
      armR.rotation.z *= 0.85;
      torso.rotation.z *= 0.85;
      g.position.y *= 0.85;
    }
  }

  return { group: g, update };
}
