// On-screen thumb joystick for touch devices (drives Walk + Drive modes).
// value.x = strafe/steer (-1..1), value.y = forward (-1..1, up = +).
export function createJoystick() {
  const isTouch = matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    new URLSearchParams(location.search).get('touch') === '1';

  const R = 56;
  const base = document.createElement('div'); base.id = 'joy';
  const knob = document.createElement('div'); knob.id = 'joyknob';
  base.appendChild(knob);
  base.style.display = 'none';
  document.body.appendChild(base);

  const value = { x: 0, y: 0 };
  let active = false, cxp = 0, cyp = 0;

  function start(e) {
    active = true;
    const r = base.getBoundingClientRect();
    cxp = r.left + r.width / 2; cyp = r.top + r.height / 2;
    base.setPointerCapture?.(e.pointerId);
    move(e); e.preventDefault();
  }
  function move(e) {
    if (!active) return;
    let dx = e.clientX - cxp, dy = e.clientY - cyp;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = dx / d * R; dy = dy / d * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    value.x = dx / R; value.y = -dy / R;
    e.preventDefault();
  }
  function end() {
    active = false; value.x = 0; value.y = 0;
    knob.style.transform = 'translate(0,0)';
  }
  base.addEventListener('pointerdown', start);
  base.addEventListener('pointermove', move);
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);
  base.addEventListener('lostpointercapture', end);

  return {
    value, isTouch,
    get magnitude() { return Math.hypot(value.x, value.y); },
    setVisible(v) { base.style.display = (v && isTouch) ? 'block' : 'none'; },
  };
}
