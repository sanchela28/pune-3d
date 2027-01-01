// C4: Procedural ambient sound — Web Audio API, no external files
// Layers: city hum, wind, birds, footsteps (walk), engine (drive), honks

let ctx = null, master = null, muted = false, started = false;
let layers = {};
let mode = 'orbit', timeOfDay = 'day';

function ensureCtx() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  } catch { return false; }
}

// ---- noise generator (brown-ish filtered noise) ----
function createNoise(type) {
  const size = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, size, ctx.sampleRate);
  const data = buf.getChannelData(0);
  if (type === 'white') {
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
  } else {
    let last = 0;
    for (let i = 0; i < size; i++) {
      const w = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * w) / 1.02;
      last = data[i];
      data[i] *= 3.5;
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

// ---- ambient city hum (low-pass filtered noise + subtle oscillator) ----
function startCityHum() {
  const noise = createNoise('brown');
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.value = 0.12;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  noise.start();

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 60;
  const oscGain = ctx.createGain();
  oscGain.gain.value = 0.03;
  osc.connect(oscGain);
  oscGain.connect(master);
  osc.start();

  layers.cityHum = { gain, oscGain, baseVol: 0.12 };
}

// ---- wind (high-pass filtered noise) ----
function startWind() {
  const noise = createNoise('white');
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 800;
  filter.Q.value = 0.3;
  const gain = ctx.createGain();
  gain.gain.value = 0.04;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  noise.start();
  layers.wind = { gain, filter, baseVol: 0.04 };
}

// ---- bird chirps (periodic short oscillator bursts) ----
function startBirds() {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  layers.birds = { gain, next: 0, baseVol: 0.06 };
}

function chirp() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const freq = 2200 + Math.random() * 1800;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * (0.7 + Math.random() * 0.6), now + 0.08);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(layers.birds.baseVol * (0.5 + Math.random() * 0.5), now + 0.015);
  g.gain.linearRampToValueAtTime(0, now + 0.06 + Math.random() * 0.06);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + 0.15);

  // sometimes a double chirp
  if (Math.random() < 0.5) {
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    const f2 = freq * (0.9 + Math.random() * 0.2);
    osc2.frequency.setValueAtTime(f2, now + 0.09);
    osc2.frequency.exponentialRampToValueAtTime(f2 * 0.8, now + 0.16);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0, now + 0.09);
    g2.gain.linearRampToValueAtTime(layers.birds.baseVol * 0.4, now + 0.10);
    g2.gain.linearRampToValueAtTime(0, now + 0.16);
    osc2.connect(g2);
    g2.connect(master);
    osc2.start(now + 0.09);
    osc2.stop(now + 0.2);
  }
}

// ---- footsteps (walk mode) ----
function startFootsteps() {
  layers.footsteps = { next: 0, moving: false, running: false };
}

function stepSound() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const noise = createNoise('white');
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 600 + Math.random() * 400;
  filter.Q.value = 1.2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.03, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  noise.connect(filter);
  filter.connect(g);
  g.connect(master);
  noise.start(now);
  noise.stop(now + 0.08);
}

// ---- engine (drive mode) ----
function startEngine() {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 300;
  filter.Q.value = 2;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  osc.start();

  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.value = 28;
  const g2 = ctx.createGain();
  g2.gain.value = 0;
  osc2.connect(g2);
  g2.connect(gain);
  osc2.start();

  layers.engine = { osc, osc2, filter, gain, speed: 0 };
}

// ---- honks (periodic random car horns) ----
function startHonks() {
  layers.honks = { next: 3 + Math.random() * 5 };
}

function honk() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const freq = 340 + Math.random() * 180;
  const dur = 0.15 + Math.random() * 0.3;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(freq, now);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(0.04 + Math.random() * 0.02, now + 0.02);
  g.gain.setValueAtTime(0.04, now + dur - 0.03);
  g.gain.linearRampToValueAtTime(0, now + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.01);

  // sometimes a double honk
  if (Math.random() < 0.3) {
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = freq * 1.05;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0, now + dur + 0.08);
    g2.gain.linearRampToValueAtTime(0.035, now + dur + 0.1);
    g2.gain.linearRampToValueAtTime(0, now + dur + 0.1 + dur * 0.7);
    osc2.connect(g2);
    g2.connect(master);
    osc2.start(now + dur + 0.08);
    osc2.stop(now + dur + 0.1 + dur * 0.7 + 0.01);
  }
}

// ---- public API ----

function startAll() {
  if (started || !ensureCtx()) return;
  started = true;
  startCityHum();
  startWind();
  startBirds();
  startFootsteps();
  startEngine();
  startHonks();
}

export function setupSound() {
  // start on first user gesture (autoplay policy)
  const gesture = () => {
    startAll();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    removeEventListener('click', gesture);
    removeEventListener('touchstart', gesture);
    removeEventListener('keydown', gesture);
  };
  addEventListener('click', gesture);
  addEventListener('touchstart', gesture);
  addEventListener('keydown', gesture);

  // mute toggle button
  const btn = document.createElement('button');
  btn.className = 'toolbtn';
  btn.id = 'soundbtn';
  btn.textContent = '🔊 Sound';
  btn.onclick = () => {
    muted = !muted;
    btn.textContent = muted ? '🔇 Mute' : '🔊 Sound';
    if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 0.1);
  };
  const tools = document.getElementById('tools');
  if (tools) tools.appendChild(btn);

  let elapsed = 0;

  return {
    update(dt, navMode, driveSpeed, walkMoving, walkRunning) {
      if (!started || muted) return;
      elapsed += dt;
      mode = navMode || 'orbit';

      // birds chirp periodically (more during day, less at night)
      if (layers.birds) {
        layers.birds.next -= dt;
        if (layers.birds.next <= 0) {
          chirp();
          const interval = timeOfDay === 'night' ? 4 + Math.random() * 8 : 1.5 + Math.random() * 4;
          layers.birds.next = interval;
        }
      }

      // footsteps
      if (layers.footsteps && mode === 'walk') {
        if (walkMoving) {
          layers.footsteps.next -= dt;
          if (layers.footsteps.next <= 0) {
            stepSound();
            layers.footsteps.next = walkRunning ? 0.25 : 0.42;
          }
        } else {
          layers.footsteps.next = 0;
        }
      }

      // engine sound: ramp with speed
      if (layers.engine) {
        const target = mode === 'drive' ? Math.abs(driveSpeed || 0) : 0;
        layers.engine.speed += (target - layers.engine.speed) * Math.min(1, 5 * dt);
        const s = layers.engine.speed;
        const vol = Math.min(0.12, s * 0.003);
        layers.engine.gain.gain.value = vol;
        layers.engine.osc.frequency.value = 55 + s * 1.8;
        layers.engine.filter.frequency.value = 300 + s * 6;
      }

      // wind — stronger when driving fast or in orbit (high up)
      if (layers.wind) {
        let wv = layers.wind.baseVol;
        if (mode === 'drive') wv += Math.min(0.06, Math.abs(driveSpeed || 0) * 0.001);
        layers.wind.gain.gain.value = wv;
      }

      // honks
      if (layers.honks) {
        layers.honks.next -= dt;
        if (layers.honks.next <= 0) {
          honk();
          layers.honks.next = 3 + Math.random() * 7;
        }
      }

      // time-of-day adjustments
      if (layers.cityHum) {
        const nightMul = timeOfDay === 'night' ? 0.4 : timeOfDay === 'evening' ? 0.7 : 1;
        layers.cityHum.gain.gain.value = layers.cityHum.baseVol * nightMul;
        layers.cityHum.oscGain.gain.value = 0.03 * nightMul;
      }
    },

    setTimeOfDay(t) { timeOfDay = t; },

    get muted() { return muted; },

    setMuted(m) {
      muted = m;
      const btn = document.getElementById('soundbtn');
      if (btn) btn.textContent = muted ? '🔇 Mute' : '🔊 Sound';
      if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 0.1);
    },
  };
}
