# Pune 3D — Feature Roadmap & Milestones

> Prioritized milestone list to bring Pune 3D to Bareilly-level polish.
> Reference: https://bareilly.prahladsingh.in/
> Last updated: 2027-01-01

---

## Execution Order

```
Phase 1 (Visual Foundation):  M1 → M7 → M3
Phase 2 (Interaction):        M4 → M5 → M8
Phase 3 (Performance):        M6
Phase 4 (Life & Events):      M2 → M9 → M10
```

---

## Status Legend

- [ ] Not started
- [~] In progress
- [x] Done

---

## M1: Core Visual Polish (High Impact, Foundation)

These improve the look dramatically and are prerequisites for later features.

- [ ] **1.1 Satellite ground texture** (P0, Medium)
  Replace procedural canvas with real satellite imagery (Google Earth tiles or Mapbox).

- [ ] **1.2 Procedural sky with clouds** (P0, High)
  Replace gradient ShaderMaterial with full cloud simulation (noise-driven high/low clouds, wind scroll).

- [ ] **1.3 Stars in night sky** (P1, Low)
  Add twinkling stars to sky shader when timeMode === 'night'.

- [ ] **1.4 Sun/Moon disc** (P1, Low)
  Render visible sun/moon in sky shader matching light direction.

- [ ] **1.5 Cloud shadows on ground** (P1, Medium)
  Noise texture projected as shadow modulation on terrain.

- [ ] **1.6 Atmospheric haze / fog shader** (P1, High)
  Sun-glow haze, view-angle-dependent scattering, color grading.

---

## M2: Water & River System

Bareilly's biggest visual differentiator — Mula-Mutha river through Pune deserves this.

- [ ] **2.1 Animated water shader** (P0, High)
  Replace flat blue ShapeGeometry with flow animation, reflections, ripples.

- [ ] **2.2 River bank terrain** (P1, Medium)
  Sloped earth geometry along river edges with procedural textures.

- [ ] **2.3 River vegetation** (P2, Medium)
  Sand, water plants, riverbed plot textures near banks.

---

## M3: Lighting & Night Scene

Street lights that actually illuminate buildings and roads transform the night mode.

- [ ] **3.1 Street light geometry** (P0, Medium)
  Place lamp post models along major roads.

- [ ] **3.2 Dynamic point lights** (P0, High)
  Up to 14 nearest-to-camera point lights with real material illumination
  (shader injection like Bareilly).

- [ ] **3.3 Spot cone falloff** (P1, Medium)
  Street lights with directional cone, not omnidirectional.

- [ ] **3.4 Color grading post-process** (P2, Medium)
  S-curve contrast, warm/cool tonal split in fog shader.

---

## M4: Vehicle System & Drive Mode Upgrade

Bareilly has 9 vehicles. Pune currently has 1 basic car.

- [ ] **4.1 Vehicle picker UI** (P0, Medium)
  Modal overlay to choose vehicle before entering Drive mode.

- [ ] **4.2 Auto-rickshaw model** (P0, Medium)
  Iconic Pune 3-wheeler with distinct geometry.

- [ ] **4.3 Bike/motorcycle model** (P1, Medium)
  Two-wheeler geometry + physics (faster turn, narrower).

- [ ] **4.4 PMPML bus model** (P1, Medium)
  Pune city bus with larger geometry, slower speed, wider turns.

- [ ] **4.5 Speedometer UI** (P0, Low)
  km/h display during drive mode.

- [ ] **4.6 Horn per vehicle** (P1, Low)
  Distinct horn sound for each vehicle type.

- [ ] **4.7 Self-drive / manual toggle** (P2, High)
  AI pathfinding along roads vs player control.

- [ ] **4.8 Vehicle engine sounds** (P2, Medium)
  Distinct audio per vehicle type (auto putt-putt, bike rev, bus diesel).

---

## M5: Walk & Fly Mode Enhancement

Currently walk works. Add fly mode and polish walk.

- [ ] **5.1 Fly mode** (P0, Low)
  Free bird's-eye camera with WASD + Q/E altitude, no collision.

- [ ] **5.2 Walk mode polish** (P1, Medium)
  First-person toggle option, street-level perspective.

- [ ] **5.3 On-screen keyboard hints** (P1, Low)
  Show W/A/S/D/E/H/V/Esc keys during walk/drive (like Bareilly).

- [ ] **5.4 Menu overlay (Esc)** (P1, Medium)
  Pause menu with "Keep playing", "Exit to map", "Graphics" options.

---

## M6: Data Pipeline & Performance

Binary format is a game-changer for 102K buildings.

- [ ] **6.1 Binary city data format** (P0, High)
  Convert city.json (10.5MB) to packed binary (like Bareilly's city.bin, ~3-4MB).

- [ ] **6.2 Streaming load with progress** (P0, Medium)
  Show MB downloaded in loading bar.

- [ ] **6.3 Region-based loading** (P1, High)
  Split city into tiles, load nearest regions first.

- [ ] **6.4 Object3D updateMatrix cache** (P1, Medium)
  Skip redundant matrix rebuilds (Bareilly's optimization).

- [ ] **6.5 Mobile shadow optimization** (P2, Medium)
  Custom 4-tap bilinear PCF shader patch for mobile.

---

## M7: Ground Detail Shader

Replace canvas texture with GPU-side procedural noise.

- [ ] **7.1 Ground noise shader** (P0, High)
  Multi-octave noise for grass/soil variation in fragment shader.

- [ ] **7.2 Terrain type blending** (P1, Medium)
  Smooth transitions between grass, soil, pavement.

- [ ] **7.3 Distance-adaptive detail** (P2, Medium)
  Reduce noise octaves at distance (like Bareilly's px-based LOD).

---

## M8: UI & UX Polish

Small touches that add up to a professional feel.

- [ ] **8.1 Scrollable place category chips** (P1, Medium)
  Horizontal row with arrow buttons for landmark categories.

- [ ] **8.2 Search with highlighted matches** (P1, Low)
  Bold matched substring in results, keyboard nav (up/down/enter).

- [ ] **8.3 Compass needle** (P1, Low)
  Rotating compass SVG showing north direction.

- [ ] **8.4 Tilt slider** (P1, Medium)
  Continuous analog tilt control (replaces Top/Side binary toggle).

- [ ] **8.5 Share with current position** (P2, Low)
  Encode lat/lon/zoom in share URL.

- [ ] **8.6 Error fallback screen** (P2, Low)
  Dedicated "sorry" overlay for WebGL/network failures.

- [ ] **8.7 Custom font (Devanagari-optimized)** (P2, Low)
  Load Baloo 2 or Noto Sans Devanagari.

---

## M9: Trains & Transport Life

Moving trains and richer traffic make the city feel alive.

- [ ] **9.1 Pune Metro train** (P0, Medium)
  Multi-car train on metro rail lines with actual route following.

- [ ] **9.2 Auto-rickshaw NPC traffic** (P1, Low)
  Mix auto-rickshaws into existing traffic system.

- [ ] **9.3 Bus NPC traffic** (P1, Low)
  PMPML buses on trunk/primary roads.

- [ ] **9.4 Two-wheeler NPC traffic** (P2, Low)
  Bikes weaving through traffic.

---

## M10: Events & Special Features

Pune-specific events beyond what's already built.

- [ ] **10.1 Ganesh Chaturthi** (P0, High)
  Procession animations, mandal decorations at landmarks.

- [ ] **10.2 New Year fireworks** (P1, Medium)
  Particle fireworks at Shaniwar Wada / FC Road.

- [ ] **10.3 Pune Marathon route** (P2, High)
  Highlight marathon route with animated runners.

---

## Already Done in Pune (not in Bareilly)

These are Pune's unique strengths to keep and polish:

- [x] Seasonal events: Diwali diyas, Holi powder, Monsoon rain, Republic/Independence Day flags, Winter fog
- [x] Procedural audio (zero external files) — city hum, wind, birds, footsteps, engine, honks
- [x] Procedural building facades — windows, shops, rooftop tanks, 5 color palettes
- [x] Building collision with wall-sliding (walk + drive)
- [x] Cinematic Bezier intro flyover
- [x] 3rd-person character in Indian attire (kurta-pajama)
- [x] Hindi/English bilingual UI (full i18n)
- [x] City tour mode (automated landmark flythrough)
- [x] Visitor counter (localStorage)
- [x] Airport runways
- [x] Trees (procedural trunk + canopy)
- [x] CSS2D label system for landmarks/POIs
- [x] Touch joystick for mobile
- [x] Graphics quality toggle (High/Medium/Low)
- [x] URL deep-linking (mode, time, focus, lang)

---

## Quick Reference: Bareilly vs Pune

| Metric           | Bareilly           | Pune (current)     |
|-------------------|--------------------|--------------------|
| Codebase          | ~15K LOC, monolith | ~2,587 LOC, modular |
| Data format       | Binary (city.bin)  | JSON (city.json)   |
| Data size         | ~3-4 MB streamed   | ~10.5 MB JSON      |
| Buildings         | Binary packed      | 102K (InstancedMesh) |
| Roads             | Binary packed      | 47K (ribbon geo)   |
| Landmarks         | Category chips     | 323 (CSS2D labels) |
| Vehicles          | 9 types            | 1 (basic car)      |
| Nav modes         | Walk/Drive/Fly     | Orbit/Walk/Drive/Tour |
| Sky               | Clouds + stars     | Gradient only      |
| Water             | Full river shader  | Flat blue polygons |
| Ground            | Satellite + noise  | Canvas texture     |
| Night lights      | 14 real point lights | Emissive particles |
| Audio             | External files     | Procedural (Web Audio) |
| Seasons           | Fireworks only     | 6 festivals        |
| Build tool        | Custom packer      | Vite               |
