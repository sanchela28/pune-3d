// C5: search, language (EN/HI), share, graphics quality
export const I18N = {
  en: {
    title: '🚩 Pune in 3D',
    orbit: '🧭 Orbit', walk: '🚶 Walk', drive: '🚗 Drive', tour: '🎬 City Tour',
    live: 'Live', day: 'Day', evening: 'Evening', night: 'Night',
    search: 'Search a place…',
    help: '🖱️ Drag to orbit · Scroll to zoom · Right-drag to pan<br/>⌨️ W/A/S/D to move',
    buildings: 'buildings', roads: 'roads', rail: 'rail', parks: 'parks',
    water: 'water', landmarks: 'landmarks', places: 'places',
    share: '🔗 Share', graphics: '⚙️ Graphics', langBtn: 'हिंदी', copied: 'Link copied!',
    sound: '🔊 Sound', soundOff: '🔇 Mute',
    visitors: 'visitors', welcomeBack: 'Welcome back!',
    diwali: '🪔 Diwali', holi: '🎨 Holi', monsoon: '🌧️ Monsoon',
    'republic-day': '🇮🇳 Republic Day', 'independence-day': '🇮🇳 Independence Day',
    winter: '❄️ Winter',
  },
  hi: {
    title: '🚩 पुणे 3D',
    orbit: '🧭 घुमाव', walk: '🚶 चलें', drive: '🚗 चलाएँ', tour: '🎬 सिटी टूर',
    live: 'लाइव', day: 'दिन', evening: 'शाम', night: 'रात',
    search: 'जगह खोजें…',
    help: '🖱️ घुमाने के लिए खींचें · ज़ूम के लिए स्क्रॉल<br/>⌨️ चलने के लिए W/A/S/D',
    buildings: 'इमारतें', roads: 'सड़कें', rail: 'रेल', parks: 'उद्यान',
    water: 'जल', landmarks: 'स्थल', places: 'स्थान',
    share: '🔗 शेयर', graphics: '⚙️ ग्राफ़िक्स', langBtn: 'English', copied: 'लिंक कॉपी हो गया!',
    sound: '🔊 ध्वनि', soundOff: '🔇 म्यूट',
    visitors: 'आगंतुक', welcomeBack: 'पुनः स्वागत!',
    diwali: '🪔 दिवाली', holi: '🎨 होली', monsoon: '🌧️ मानसून',
    'republic-day': '🇮🇳 गणतंत्र दिवस', 'independence-day': '🇮🇳 स्वतंत्रता दिवस',
    winter: '❄️ सर्दी',
  },
};

export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
}

export function setupUI(ctx) {
  const { scene, camera, controls, renderer, city, nav, onLang } = ctx;
  let lang = new URLSearchParams(location.search).get('lang') === 'hi' ? 'hi' : 'en';
  const dpr = window.devicePixelRatio || 1;

  // ---------- SEARCH ----------
  const idx = [];
  city.landmarks.forEach(l => idx.push({ label: l.name, x: l.c[0], z: l.c[1], lmk: true }));
  city.pois.forEach(p => idx.push({ label: p.n, x: p.x, z: p.z }));

  const wrap = document.createElement('div'); wrap.id = 'searchbox';
  const input = document.createElement('input'); input.type = 'text';
  input.placeholder = I18N.en.search; input.autocomplete = 'off';
  const results = document.createElement('div'); results.id = 'searchresults';
  wrap.appendChild(input); wrap.appendChild(results);
  const leftPanel = document.getElementById('left-panel');
  const statsEl = document.getElementById('stats');
  leftPanel.insertBefore(wrap, statsEl);

  function flyTo(x, z) {
    if (nav.mode !== 'orbit') nav.setMode('orbit');
    const isFC = !!city.meta.full_city;
    const off = isFC ? 300 : 55;
    const h = isFC ? 250 : 42;
    controls.target.set(x, 6, z);
    camera.position.set(x + off, h, z + off);
  }
  function renderResults(q) {
    results.innerHTML = '';
    if (!q) { results.style.display = 'none'; return; }
    const ql = q.toLowerCase();
    const hits = idx.filter(o => o.label.toLowerCase().includes(ql)).slice(0, 8);
    if (!hits.length) { results.style.display = 'none'; return; }
    hits.forEach(o => {
      const r = document.createElement('div'); r.className = 'sresult';
      r.textContent = (o.lmk ? '★ ' : '📍 ') + o.label;
      r.onclick = () => { flyTo(o.x, o.z); results.style.display = 'none'; input.value = o.label; };
      results.appendChild(r);
    });
    results.style.display = 'block';
  }
  input.addEventListener('input', () => renderResults(input.value.trim()));
  input.addEventListener('focus', () => renderResults(input.value.trim()));
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) results.style.display = 'none'; });

  // ---------- TOOLS (share / graphics / language) ----------
  const tools = document.createElement('div'); tools.id = 'tools';
  const shareBtn = document.createElement('button'); shareBtn.className = 'toolbtn';
  const gfxBtn = document.createElement('button'); gfxBtn.className = 'toolbtn';
  const langBtn = document.createElement('button'); langBtn.className = 'toolbtn';
  tools.append(shareBtn, gfxBtn, langBtn); document.body.appendChild(tools);

  // share
  shareBtn.onclick = async () => {
    const t = document.querySelector('.timebtn.on')?.dataset.t || 'day';
    const m = document.querySelector('.navbtn.on')?.dataset.m || 'orbit';
    const url = `${location.origin}${location.pathname}?time=${t}&mode=${m}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Pune in 3D', url });
      else { await navigator.clipboard.writeText(url); toast(I18N[lang].copied); }
    } catch (e) { try { await navigator.clipboard.writeText(url); toast(I18N[lang].copied); } catch {} }
  };

  // graphics quality
  const Q = ['High', 'Medium', 'Low']; let qi = 0;
  function applyQuality() {
    const q = Q[qi];
    if (q === 'High') { renderer.setPixelRatio(Math.min(dpr, 2)); renderer.shadowMap.enabled = true; }
    else if (q === 'Medium') { renderer.setPixelRatio(1.3); renderer.shadowMap.enabled = true; }
    else { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; }
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mm => (mm.needsUpdate = true)); });
    gfxBtn.textContent = `⚙️ ${q}`;
  }
  gfxBtn.onclick = () => { qi = (qi + 1) % Q.length; applyQuality(); };

  // language
  function applyLang() {
    const d = I18N[lang];
    document.querySelector('#hud h1').textContent = d.title;
    const help = document.getElementById('helptext'); if (help) help.innerHTML = d.help;
    input.placeholder = d.search;
    document.querySelectorAll('.navbtn').forEach(b => { if (d[b.dataset.m]) b.textContent = d[b.dataset.m]; });
    document.querySelectorAll('.timebtn').forEach(b => { if (d[b.dataset.t]) b.textContent = d[b.dataset.t]; });
    shareBtn.textContent = d.share;
    langBtn.textContent = d.langBtn;
    const soundEl = document.getElementById('soundbtn');
    if (soundEl) soundEl.textContent = soundEl.textContent.includes('🔇') ? d.soundOff : d.sound;
    const seasonEl = document.getElementById('seasonbadge');
    if (seasonEl && seasonEl.dataset.event) seasonEl.textContent = d[seasonEl.dataset.event] || '';
    const visEl = document.getElementById('visitorcount');
    if (visEl) visEl.innerHTML = `👥 <b>${visEl.dataset.count}</b> ${d.visitors}`;
    if (onLang) onLang(lang);
  }
  langBtn.onclick = () => { lang = lang === 'en' ? 'hi' : 'en'; applyLang(); };

  applyQuality();
  applyLang();
  return { get lang() { return lang; } };
}
