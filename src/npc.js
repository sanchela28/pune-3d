import * as THREE from 'three';

const NPC_DATA = [
  {
    name: 'Kaka', x: 570, z: 2828, ang: 0,
    outfit: { top: '#ff6600', bottom: '#ffffff', skin: '#c68642' },
    gender: 'male',
    hi: 'अरे वाह! शनिवार वाड्यात आलात? इथे पेशव्यांचा इतिहास आहे!',
    hiEn: 'Welcome to Shaniwar Wada! This is the seat of the Peshwa rulers!',
    options: [
      { label: 'Tell me about Shaniwar Wada', reply: 'शनिवार वाडा 1732 मध्ये बाजीराव पेशव्यांनी बांधला. हा मराठा साम्राज्याचा केंद्रबिंदू होता!', replyEn: 'Shaniwar Wada was built in 1732 by Bajirao Peshwa. It was the centre of the Maratha Empire!' },
      { label: 'Best food nearby?', reply: 'इथून जवळच बेडेकर मिसळ आणि काटकिर्र चिवडा मिळतो. अगदी फेमस आहे!', replyEn: 'Bedekar Misal and Katkirr Chivda are famous nearby. Must try!' },
      { label: 'Bye!', reply: 'पुन्हा या! जय शिवाजी!', replyEn: 'Come again! Jai Shivaji!' },
    ]
  },
  {
    name: 'Tai', x: 640, z: 3184, ang: Math.PI,
    outfit: { top: '#e8c020', bottom: '#cc3366', skin: '#b07040', saree: true },
    gender: 'female',
    hi: 'गणपती बाप्पा मोरया! दगडूशेठ गणपती दर्शनाला आलात?',
    hiEn: 'Ganpati Bappa Morya! Have you come for darshan at Dagdusheth Ganpati?',
    options: [
      { label: 'Tell me about this temple', reply: 'दगडूशेठ हलवाई गणपती मंदिर 1893 मध्ये बांधले. पुण्यातील सर्वात प्रसिद्ध गणपती!', replyEn: 'Dagdusheth Halwai Ganpati temple was built in 1893. The most famous Ganpati in Pune!' },
      { label: 'When is the best time to visit?', reply: 'गणेशोत्सवात या! दहा दिवस सगळे पुणे सजते!', replyEn: 'Visit during Ganesh Chaturthi! The whole of Pune celebrates for ten days!' },
      { label: 'Bye!', reply: 'बाप्पा तुम्हाला आशीर्वाद देतील!', replyEn: 'Bappa will bless you!' },
    ]
  },
  {
    name: 'Bhau', x: 2533, z: 1837, ang: -Math.PI / 2,
    outfit: { top: '#2244aa', bottom: '#333333', skin: '#a0603a' },
    gender: 'male',
    hi: 'पुणे स्टेशनला आलात? इथून मुंबई-पुणे ट्रेन दर 5 मिनिटांनी!',
    hiEn: 'Welcome to Pune Station! Mumbai-Pune trains run every 5 minutes from here!',
    options: [
      { label: 'Tell me about Pune Station', reply: 'पुणे जंक्शन 1858 मध्ये बांधले. दररोज 3 लाख प्रवासी इथून प्रवास करतात!', replyEn: 'Pune Junction was built in 1858. Over 3 lakh passengers travel through daily!' },
      { label: 'How to reach Shaniwar Wada?', reply: 'ऑटो किंवा बसने 15 मिनिटांत पोहोचाल. लक्ष्मी रोडवरून जा!', replyEn: 'Take an auto or bus, 15 minutes via Laxmi Road!' },
      { label: 'Bye!', reply: 'प्रवास सुखाचा! पुणे एन्जॉय करा!', replyEn: 'Have a great journey! Enjoy Pune!' },
    ]
  },
  {
    name: 'Dada', x: -950, z: 3117, ang: Math.PI / 4,
    outfit: { top: '#228833', bottom: '#ddd5c8', skin: '#c08050' },
    gender: 'male',
    hi: 'डेक्कन परिसरात आलात? इथे कॉलेज, कॅफे आणि मज्जा!',
    hiEn: 'Welcome to Deccan area! Colleges, cafes and fun all around!',
    options: [
      { label: 'What\'s special about Deccan?', reply: 'फर्ग्युसन कॉलेज, गुडलक चौक, वैशाली रेस्टॉरंट! पुण्याचे हृदय आहे!', replyEn: 'Ferguson College, Goodluck Chowk, Vaishali Restaurant! This is the heart of Pune!' },
      { label: 'Best café here?', reply: 'वैशाली मध्ये मस्त डोसा मिळतो! आणि गुडलक चहा!', replyEn: 'Vaishali has amazing dosa! And Goodluck for tea!' },
      { label: 'Bye!', reply: 'फिरत राहा! पुणे भटकायला मजा येते!', replyEn: 'Keep exploring! Pune is fun to roam!' },
    ]
  },
  {
    name: 'Akka', x: 4485, z: 924, ang: -Math.PI / 3,
    outfit: { top: '#cc2266', bottom: '#2244aa', skin: '#b87040', saree: true },
    gender: 'female',
    hi: 'कोरेगाव पार्कला आलात? पुण्याचा सर्वात मॉडर्न एरिया!',
    hiEn: 'Welcome to Koregaon Park! The most modern area of Pune!',
    options: [
      { label: 'What\'s here?', reply: 'ओशो आश्रम, ट्रेंडी कॅफे, बुटिक स्टोर्स! पुण्याचा हिप एरिया!', replyEn: 'Osho Ashram, trendy cafes, boutique stores! The hip area of Pune!' },
      { label: 'Good restaurants?', reply: 'मलाका स्पाइस, डारियो\'स, आणि ब्लू नाइल! सगळे फेमस!', replyEn: 'Malaka Spice, Dario\'s, and Blue Nile! All famous!' },
      { label: 'Bye!', reply: 'एन्जॉय करा! कोरेगाव पार्क नाईटलाईफ बेस्ट आहे!', replyEn: 'Enjoy! KP nightlife is the best!' },
    ]
  },
  {
    name: 'Mama', x: -10944, z: -5117, ang: 0,
    outfit: { top: '#4466cc', bottom: '#333', skin: '#c08850' },
    gender: 'male',
    hi: 'हिंजवडीत आलात? IT पार्कचे घर! पुण्याचे Silicon Valley!',
    hiEn: 'Welcome to Hinjawadi! Home of IT parks! Pune\'s Silicon Valley!',
    options: [
      { label: 'Tell me about Hinjawadi', reply: 'राजीव गांधी इन्फोटेक पार्क इथे आहे. Infosys, Wipro, TCS सगळे इथेच!', replyEn: 'Rajiv Gandhi Infotech Park is here. Infosys, Wipro, TCS — all are here!' },
      { label: 'Traffic is bad here?', reply: 'हो! पण मेट्रो येतेय! लवकरच सुधारणा होईल!', replyEn: 'Yes! But metro is coming! It will improve soon!' },
      { label: 'Bye!', reply: 'काम करा, पैसा कमवा! जय हिंद!', replyEn: 'Work hard, earn well! Jai Hind!' },
    ]
  },
  {
    name: 'Mavshi', x: 1456, z: 4898, ang: Math.PI / 2,
    outfit: { top: '#9933cc', bottom: '#22aa44', skin: '#a86838', saree: true },
    gender: 'female',
    hi: 'स्वारगेटला आलात? पुण्याचा मुख्य बस स्टँड!',
    hiEn: 'Welcome to Swargate! The main bus stand of Pune!',
    options: [
      { label: 'Where can I go from here?', reply: 'मुंबई, कोल्हापूर, सातारा, महाबळेश्वर! कुठेही जा!', replyEn: 'Mumbai, Kolhapur, Satara, Mahabaleshwar! Go anywhere!' },
      { label: 'Good street food?', reply: 'इथला वडा पाव आणि भेळ अप्रतिम आहे!', replyEn: 'The vada pav and bhel here are amazing!' },
      { label: 'Bye!', reply: 'बस पकडा आणि मजा करा!', replyEn: 'Catch a bus and enjoy!' },
    ]
  },
  {
    name: 'Anna', x: -4538, z: 4230, ang: -Math.PI / 4,
    outfit: { top: '#cc6600', bottom: '#eee', skin: '#b87848' },
    gender: 'male',
    hi: 'कोथरूडला आलात? पुण्यातील सर्वात मोठा उपनगर!',
    hiEn: 'Welcome to Kothrud! The largest suburb of Pune!',
    options: [
      { label: 'What\'s special here?', reply: 'MIT कॉलेज, कार्वे रोड, आणि मस्त बेकरी! पुण्याचा चेहरा!', replyEn: 'MIT College, Karve Road, and great bakeries! The face of Pune!' },
      { label: 'Any temple nearby?', reply: 'पर्वती मंदिर जवळच आहे! सुंदर व्ह्यू मिळतो!', replyEn: 'Parvati Temple is nearby! Beautiful view!' },
      { label: 'Bye!', reply: 'पुन्हा भेटू! कोथरूड बेस्ट!', replyEn: 'Meet again! Kothrud is the best!' },
    ]
  },
];

function createNPCMesh(data) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: data.outfit.skin, roughness: 0.7 });
  const topMat = new THREE.MeshStandardMaterial({ color: data.outfit.top, roughness: 0.75 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: data.outfit.bottom, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: data.gender === 'female' ? '#1a0a0a' : '#0a0a0a', roughness: 1 });
  const eyeWhite = new THREE.MeshBasicMaterial({ color: '#fff' });
  const eyePupil = new THREE.MeshBasicMaterial({ color: '#1a1008' });

  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  };

  // head
  g.add(mk(new THREE.SphereGeometry(0.17, 12, 10), skin, 0, 1.80, 0));
  // eyes
  g.add(mk(new THREE.SphereGeometry(0.03, 8, 6), eyeWhite, 0.13, 1.82, 0.06));
  g.add(mk(new THREE.SphereGeometry(0.03, 8, 6), eyeWhite, 0.13, 1.82, -0.06));
  g.add(mk(new THREE.SphereGeometry(0.016, 6, 5), eyePupil, 0.15, 1.82, 0.06));
  g.add(mk(new THREE.SphereGeometry(0.016, 6, 5), eyePupil, 0.15, 1.82, -0.06));
  // nose
  g.add(mk(new THREE.SphereGeometry(0.025, 6, 5), skin, 0.15, 1.78, 0));

  if (data.gender === 'female') {
    // long hair
    g.add(mk(new THREE.SphereGeometry(0.19, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat, 0, 1.83, 0));
    g.add(mk(new THREE.BoxGeometry(0.14, 0.35, 0.30), hairMat, -0.08, 1.70, 0));
    // bindi
    g.add(mk(new THREE.SphereGeometry(0.015, 6, 4), new THREE.MeshBasicMaterial({ color: '#cc0000' }), 0.16, 1.87, 0));
    // earrings
    g.add(mk(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshStandardMaterial({ color: '#ffd700', metalness: 0.8 }), -0.01, 1.74, 0.17));
    g.add(mk(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshStandardMaterial({ color: '#ffd700', metalness: 0.8 }), -0.01, 1.74, -0.17));
  } else {
    // short hair
    g.add(mk(new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, 0, 1.82, 0));
    g.add(mk(new THREE.BoxGeometry(0.10, 0.10, 0.34), hairMat, -0.06, 1.84, 0));
    // moustache
    g.add(mk(new THREE.BoxGeometry(0.02, 0.018, 0.08), hairMat, 0.16, 1.755, 0));
  }

  // neck
  g.add(mk(new THREE.CylinderGeometry(0.06, 0.08, 0.10, 8), skin, 0, 1.59, 0));

  if (data.outfit.saree) {
    // saree-style: blouse top + draped bottom
    g.add(mk(new THREE.BoxGeometry(0.26, 0.30, 0.44), topMat, 0, 1.38, 0));
    g.add(mk(new THREE.BoxGeometry(0.24, 0.50, 0.42), bottomMat, 0, 0.93, 0));
    // pallu drape over shoulder
    g.add(mk(new THREE.BoxGeometry(0.08, 0.40, 0.18), topMat, -0.12, 1.32, 0.18));
  } else {
    // shirt + pants
    g.add(mk(new THREE.BoxGeometry(0.28, 0.40, 0.46), topMat, 0, 1.33, 0));
    g.add(mk(new THREE.BoxGeometry(0.26, 0.48, 0.42), bottomMat, 0, 0.88, 0));
  }

  // shoulders
  g.add(mk(new THREE.SphereGeometry(0.07, 8, 6), topMat, 0, 1.50, 0.24));
  g.add(mk(new THREE.SphereGeometry(0.07, 8, 6), topMat, 0, 1.50, -0.24));

  // arms
  const armMat = data.outfit.saree ? skin : topMat;
  g.add(mk(new THREE.CylinderGeometry(0.045, 0.04, 0.50, 8), armMat, 0, 1.22, 0.28));
  g.add(mk(new THREE.CylinderGeometry(0.045, 0.04, 0.50, 8), armMat, 0, 1.22, -0.28));
  // hands
  g.add(mk(new THREE.SphereGeometry(0.035, 6, 5), skin, 0, 0.94, 0.28));
  g.add(mk(new THREE.SphereGeometry(0.035, 6, 5), skin, 0, 0.94, -0.28));

  // legs
  g.add(mk(new THREE.CylinderGeometry(0.055, 0.045, 0.45, 8), bottomMat, 0, 0.42, 0.10));
  g.add(mk(new THREE.CylinderGeometry(0.055, 0.045, 0.45, 8), bottomMat, 0, 0.42, -0.10));

  // feet
  const shoeMat = new THREE.MeshStandardMaterial({ color: data.gender === 'female' ? '#8B4513' : '#222', roughness: 0.7 });
  g.add(mk(new THREE.BoxGeometry(0.10, 0.05, 0.08), shoeMat, 0.02, 0.17, 0.10));
  g.add(mk(new THREE.BoxGeometry(0.10, 0.05, 0.08), shoeMat, 0.02, 0.17, -0.10));

  // name label above head
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(58,19,32,0.85)';
  ctx.roundRect(4, 4, 248, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#f0b23c';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(data.name, 128, 42);
  const tex = new THREE.CanvasTexture(canvas);
  const labelPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.3),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false })
  );
  labelPlane.position.set(0, 2.2, 0);
  labelPlane.renderOrder = 999;
  g.add(labelPlane);

  // chat icon above name
  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = 64; iconCanvas.height = 64;
  const ictx = iconCanvas.getContext('2d');
  ictx.fillStyle = '#f0b23c';
  ictx.beginPath();
  ictx.arc(32, 28, 20, 0, Math.PI * 2);
  ictx.fill();
  ictx.beginPath();
  ictx.moveTo(24, 44); ictx.lineTo(32, 56); ictx.lineTo(40, 44);
  ictx.fill();
  ictx.fillStyle = '#3a1320';
  ictx.font = 'bold 22px sans-serif';
  ictx.textAlign = 'center';
  ictx.fillText('💬', 32, 36);
  const iconTex = new THREE.CanvasTexture(iconCanvas);
  const iconMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.4),
    new THREE.MeshBasicMaterial({ map: iconTex, transparent: true, depthTest: false })
  );
  iconMesh.position.set(0, 2.55, 0);
  iconMesh.renderOrder = 999;
  g.add(iconMesh);

  g.traverse(o => { if (o.isMesh) o.castShadow = true; });

  g.position.set(data.x, 0.15, data.z);
  g.rotation.y = data.ang;

  return g;
}

export { NPC_DATA };

export function setupNPCs(scene, camera) {
  const npcs = [];

  // dialogue UI
  const overlay = document.createElement('div');
  overlay.id = 'npc-dialogue';
  overlay.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:30;display:none;flex-direction:column;align-items:center;padding:0 20px 20px;pointer-events:none;';
  const box = document.createElement('div');
  box.style.cssText = 'max-width:700px;width:100%;background:rgba(58,19,32,0.94);border-radius:16px 16px 0 0;padding:20px 24px;pointer-events:auto;box-shadow:0 -4px 30px rgba(0,0,0,0.5);border:2px solid rgba(240,178,60,0.4);border-bottom:none;';
  const nameEl = document.createElement('div');
  nameEl.style.cssText = 'color:#f0b23c;font-size:16px;font-weight:700;margin-bottom:8px;';
  const msgHi = document.createElement('div');
  msgHi.style.cssText = 'color:#fff;font-size:18px;font-weight:700;line-height:1.5;margin-bottom:4px;';
  const msgEn = document.createElement('div');
  msgEn.style.cssText = 'color:#e8cfc0;font-size:14px;line-height:1.4;margin-bottom:16px;opacity:0.85;';
  const optionsDiv = document.createElement('div');
  optionsDiv.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
  box.append(nameEl, msgHi, msgEn, optionsDiv);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  let activeNPC = null;
  let dialogueState = 'idle';

  function showDialogue(npc) {
    activeNPC = npc;
    dialogueState = 'greeting';
    nameEl.textContent = npc.name;
    msgHi.textContent = npc.hi;
    msgEn.textContent = npc.hiEn;
    optionsDiv.innerHTML = '';
    npc.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.style.cssText = 'background:rgba(107,36,56,0.8);color:#fff;border:1px solid rgba(240,178,60,0.4);border-radius:10px;padding:12px 18px;font-size:15px;font-weight:600;cursor:pointer;text-align:left;transition:.15s;';
      btn.innerHTML = `<span style="color:#f0b23c;margin-right:8px;font-weight:800;">${i + 1}</span> ${opt.label}`;
      btn.onmouseenter = () => btn.style.background = 'rgba(240,178,60,0.25)';
      btn.onmouseleave = () => btn.style.background = 'rgba(107,36,56,0.8)';
      btn.onclick = () => showReply(opt);
      optionsDiv.appendChild(btn);
    });
    overlay.style.display = 'flex';
  }

  function showReply(opt) {
    dialogueState = 'reply';
    msgHi.textContent = opt.reply;
    msgEn.textContent = opt.replyEn;
    optionsDiv.innerHTML = '';
    const closeBtn = document.createElement('button');
    closeBtn.style.cssText = 'background:rgba(107,36,56,0.8);color:#f0b23c;border:1px solid rgba(240,178,60,0.4);border-radius:10px;padding:12px 18px;font-size:15px;font-weight:700;cursor:pointer;text-align:center;transition:.15s;';
    closeBtn.textContent = '👋 Bye!';
    closeBtn.onmouseenter = () => closeBtn.style.background = 'rgba(240,178,60,0.25)';
    closeBtn.onmouseleave = () => closeBtn.style.background = 'rgba(107,36,56,0.8)';
    closeBtn.onclick = () => hideDialogue();
    optionsDiv.appendChild(closeBtn);
  }

  function hideDialogue() {
    overlay.style.display = 'none';
    activeNPC = null;
    dialogueState = 'idle';
  }

  // talk prompt
  const talkPrompt = document.createElement('div');
  talkPrompt.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:25;display:none;background:rgba(58,19,32,0.92);color:#f0b23c;font-size:16px;font-weight:700;padding:10px 24px;border-radius:22px;border:2px solid rgba(240,178,60,0.5);cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.5);pointer-events:auto;transition:.2s;';
  talkPrompt.textContent = '💬 Press E or Tap to Talk';
  talkPrompt.onclick = () => { if (nearestNPC) showDialogue(nearestNPC); talkPrompt.style.display = 'none'; };
  document.body.appendChild(talkPrompt);

  // on-screen direction indicators for NPCs in walk mode
  const indicatorContainer = document.createElement('div');
  indicatorContainer.style.cssText = 'position:fixed;inset:0;z-index:19;pointer-events:none;overflow:hidden;';
  document.body.appendChild(indicatorContainer);
  const indicators = [];
  for (const data of NPC_DATA) {
    const ind = document.createElement('div');
    ind.style.cssText = 'position:absolute;display:none;flex-direction:column;align-items:center;gap:2px;pointer-events:none;transition:opacity .3s;';
    const arrow = document.createElement('div');
    arrow.style.cssText = 'width:32px;height:32px;background:rgba(58,19,32,0.88);border:2px solid #f0b23c;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;color:#f0b23c;';
    arrow.textContent = '▶';
    const label = document.createElement('div');
    label.style.cssText = 'font-size:10px;font-weight:700;color:#f0b23c;text-shadow:0 1px 4px #000;white-space:nowrap;background:rgba(58,19,32,0.7);padding:2px 6px;border-radius:8px;';
    label.textContent = data.name;
    const dist = document.createElement('div');
    dist.style.cssText = 'font-size:9px;font-weight:600;color:#e8cfc0;text-shadow:0 1px 3px #000;';
    ind.append(arrow, label, dist);
    indicatorContainer.appendChild(ind);
    indicators.push({ el: ind, arrow, label, dist, data });
  }

  let nearestNPC = null;

  addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'e' && nearestNPC && dialogueState === 'idle') {
      showDialogue(nearestNPC);
      talkPrompt.style.display = 'none';
    }
    if (e.key === 'Escape' && dialogueState !== 'idle') {
      hideDialogue();
    }
  });

  // build NPC meshes
  for (const data of NPC_DATA) {
    const mesh = createNPCMesh(data);
    scene.add(mesh);
    npcs.push({ ...data, mesh });
  }

  // idle animation
  let time = 0;

  function update(dt, playerX, playerZ, mode) {
    time += dt;
    nearestNPC = null;
    let nearDist = 15;

    for (const npc of npcs) {
      // billboard name label + icon toward camera
      const labelPlane = npc.mesh.children.find(c => c.position && c.position.y > 2.1 && c.position.y < 2.4);
      const iconMesh = npc.mesh.children.find(c => c.position && c.position.y > 2.4);
      if (labelPlane) labelPlane.lookAt(camera.position);
      if (iconMesh) {
        iconMesh.lookAt(camera.position);
        iconMesh.position.y = 2.55 + Math.sin(time * 3) * 0.06;
      }

      // idle sway
      npc.mesh.rotation.y = npc.ang + Math.sin(time * 0.8 + npc.x) * 0.1;

      // proximity check in walk mode
      if (mode === 'walk') {
        const dx = npc.x - playerX, dz = npc.z - playerZ;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < nearDist) {
          nearDist = dist;
          nearestNPC = npc;
        }
      }
    }

    if (nearestNPC && dialogueState === 'idle' && mode === 'walk') {
      talkPrompt.style.display = '';
    } else if (!nearestNPC || mode !== 'walk') {
      talkPrompt.style.display = 'none';
      if (dialogueState !== 'idle' && !nearestNPC) hideDialogue();
    }

    // update direction indicators
    const w = window.innerWidth, h = window.innerHeight;
    const margin = 50;
    for (const ind of indicators) {
      const dx = ind.data.x - playerX, dz = ind.data.z - playerZ;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (mode !== 'walk' || d < 15 || dialogueState !== 'idle') {
        ind.el.style.display = 'none';
        continue;
      }
      // show indicators for NPCs within 500 units
      if (d > 500) { ind.el.style.display = 'none'; continue; }

      ind.el.style.display = 'flex';
      const ang = Math.atan2(dz, dx);
      // project direction to screen edge
      const cx = w / 2, cy = h / 2;
      const r = Math.min(cx - margin, cy - margin);
      let sx = cx + Math.cos(ang) * r;
      let sy = cy + Math.sin(ang) * r;
      // clamp to screen
      sx = Math.max(margin, Math.min(w - margin, sx));
      sy = Math.max(margin, Math.min(h - margin - 80, sy));
      ind.el.style.left = sx + 'px';
      ind.el.style.top = sy + 'px';
      ind.el.style.transform = 'translate(-50%,-50%)';

      // rotate arrow to point toward NPC
      const arrowDeg = ang * (180 / Math.PI);
      ind.arrow.style.transform = `rotate(${arrowDeg}deg)`;

      // distance label
      const meters = Math.round(d);
      ind.dist.textContent = meters + 'm';

      // fade based on distance
      ind.el.style.opacity = d > 400 ? '0.4' : d > 200 ? '0.7' : '1';
    }
  }

  return { update, hideDialogue };
}
