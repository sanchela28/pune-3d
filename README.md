# 🚩 Pune in 3D

A browser-based, Bareilly-style interactive 3D city (inspired by bareilly.prahladsingh.in),
built from real open data with Three.js. **Current area: Baner, Pune.**

---

## 🧭 CONTINUE HERE (read this first if you're picking this up cold)

**What it is:** a static Three.js site — no backend. You explore a real slice of Pune in 3D
with textured buildings, a walkable character, traffic, weather, day/night, search, EN/HI UI.

**Current state:** fully working & deployed to Netlify via GitHub auto-deploy (push `main` → it redeploys).
Area = **Baner** (box `W 73.780, S 18.553, E 73.792, N 18.564`, ~1.3 km, 2,095 buildings).

**Run it:** `npm install && npm run dev` → opens on a localhost port. Build: `npm run build` → `dist/`.

**File map (all logic is small ES modules in `src/`):**
| File | Responsibility |
|---|---|
| `index.html` | page shell + **all CSS** (HUD, nav bar, time bar, search, joystick, etc.) |
| `src/main.js` | entry point: renderer, scene, camera, lights, ground, **day/night presets**, loads `public/city.json`, wires every module, the `animate()` loop, and `?`-param handling |
| `src/buildings.js` | **procedural textured facades** (window grids, ground-floor shops, roofs, water tanks, 5 palettes) |
| `src/landmarks.js` | hand-modeled fort (Shaniwar Wada-style) / temple shikhara / palace + floating labels |
| `src/environment.js` | gradient sky dome, instanced trees, night window-lights |
| `src/life.js` | birds, plane, kites, traffic cars (path-follow), train |
| `src/navigation.js` | mode manager: Orbit / Walk / Drive / City Tour; integrates character + joystick + collision |
| `src/character.js` | 3rd-person avatar (kurta) + walk/run limb animation |
| `src/joystick.js` | mobile on-screen thumb joystick (touch only; `?touch=1` to force) |
| `src/collision.js` | occupancy-grid building collision (`blocked(x,z)`, `nearestFree(x,z)`) |
| `src/minimap.js` | 2D top-down minimap |
| `src/weather.js` | live weather (Open-Meteo, no key) + rain particles |
| `src/ui.js` | search-a-place, EN/HI i18n dictionary, share link, graphics quality |
| `scripts/build_city.py` | builds `public/city.json` from the data files |
| `scripts/build_area.sh` | **one command to switch to any Pune area** |

**Coordinate convention:** footprints/paths are `[x, z]` in **metres**, origin at box centre; `y` is up.
North ≈ `-z`. Buildings face/extrude upward; heading angle `ang` → object `rotation.y = -ang`.

**Gotchas / things that bit us (don't re-learn these):**
- **Overpass API needs a `User-Agent` header** or it returns `406 Not Acceptable`.
- **Switching area needs the source file** `/home/nexapp/Downloads/pune_pcmc_buildings.csv.gz`
  (102 MB, 1.09 M buildings, **gitignored / not in the repo**). The app itself runs fine without it
  because `public/city.json` is committed — you only need it to rebuild a different area.
- **Headless screenshot check:** `google-chrome --headless=new --use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader --user-data-dir=<unique-per-run> --virtual-time-budget=9000 --screenshot=x.png <url>`.
  Camera **lerps don't fully converge** under virtual-time, so snap cameras for verification shots.
- Dev server runs on **port 5190** (avoids the user's other projects on 5173).
- `base: './'` in `vite.config.js` (works from any host path). `dist/` is gitignored — Netlify builds it.

**Done:** M1–M5, S2, C1, C2, C3, C5, mobile joystick, building collision (see Status below).
**Not done (optional, toward full Bareilly parity):** C4 sound · C6 satellite ground + cinematic intro ·
C7 seasonal events + visitor counter. Possible polish: load a rigged `.glb` human for photoreal character;
richer facades; traffic that respects lanes/one-ways.

---

## Run it
```bash
npm install
npm run dev      # open the printed localhost URL
```

## Build for deploy
```bash
npm run build    # outputs to dist/  (static — host anywhere, e.g. Netlify)
```

## Data sources
- **Buildings:** Google Open Buildings (footprints) — heights estimated from footprint area.
- **Roads / rail / water / parks / POIs:** OpenStreetMap via Overpass API.
- Processed into `public/city.json` by `scripts/build_city.py`.

## Switch to any Pune area (one command)
The scene is area-agnostic. To rebuild `city.json` for a different box:
```bash
# build_area.sh  W  S  E  N  "Area Name"   (W,E = longitude; S,N = latitude)
bash scripts/build_area.sh 73.780 18.553 73.792 18.564 "Baner — Pune"
```
Current area: **Baner — Pune** (~1.3 km, 2,095 buildings). Draw a box at https://bboxfinder.com to pick another.

## Rebuild the data
```bash
# 1. filter buildings to the box (from the Pune+PCMC csv.gz)
mkdir -p data
gzip -dc pune_pcmc_buildings.csv.gz | \
  awk -F',' 'NR==1 || ($1>=18.513267 && $1<=18.521487 && $2>=73.853531 && $2<=73.857608)' \
  > data/buildings_box.csv
# 2. fetch OSM (needs a User-Agent header)
curl -s -H "User-Agent: pune-3d-map/1.0" --data-urlencode "data@scripts/overpass_query.txt" \
  https://overpass-api.de/api/interpreter -o scripts/osm_raw.json
# 3. build city.json
python3 scripts/build_city.py
```

## Status
- [x] **M1** — Data pipeline (`city.json`: 2,007 buildings, 220 roads, 45 POIs)
- [x] **M2** — Basic 3D render (buildings, ground, roads, lighting, camera, HUD)
- [x] **M3** — Gradient sky, day/night toggle (`🌙`/`☀️` or `?time=night`), city window-lights at night, trees in parks, reflective water
- [x] **M4** — Hand-modeled landmarks (Shaniwar Wada fort, temples, Lal Mahal), POI labels, minimap, `?focus=` camera
- [x] **M5** — Mobile/perf tuning (lower pixel-ratio + shadow map + touch controls on phones), relative asset paths, production build + deploy config
- [x] **S2** — Attractive **textured buildings** (procedural facades: window grids, ground-floor shops, flat roofs, rooftop water tanks, 5 palettes) + one-command area switching (`build_area.sh`)
- [x] **C1** — Life & motion: birds, plane, kites, traffic cars on real roads, a train on the rail line
- [x] **C2** — Navigation: 🧭 Orbit · 🚶 **Walk (3rd-person character avatar** in kurta, WASD to walk, Shift to run, drag to orbit cam, scroll to zoom, animated limbs) · 🚗 Drive (chase-cam car) · 🎬 City Tour (auto landmark fly-through)
- [x] **Mobile** — on-screen thumb **joystick** (bottom-left) drives Walk + Drive on touch devices; push far to run. `?touch=1` forces it on desktop for testing.
- [x] **C3** — Time-of-day **Live / Day / Evening / Night** + **live weather** (Open-Meteo, free/no-key) with rain particles
- [x] **C5** — **Search a place**, **Hindi/English** (full Devanagari UI), **Share** link, **Graphics** quality (High/Medium/Low)

### URL options (handy for demos/screenshots)
`?mode=walk|drive|tour` · `?time=live|day|evening|night` · `?lang=hi` · `?focus=<landmark>` (`&low=1` for street level)

### Not done yet (optional, toward full Bareilly parity)
C4 sound · C6 satellite ground + cinematic intro · C7 seasonal events + visitor counter

## Deploy (static site — works on any host)
The `dist/` folder after `npm run build` is a complete static site.

**Fastest — Netlify Drop (no account/git needed):**
1. Run `npm run build`
2. Go to https://app.netlify.com/drop
3. Drag the whole **`dist/`** folder onto the page → you get a live URL instantly.

**Git auto-deploy (Netlify/Vercel):** push this repo to GitHub, "New site from Git", pick the repo — `netlify.toml` already sets build `npm run build` + publish `dist`.

Also works on Vercel, GitHub Pages, Cloudflare Pages (base path is `./` so it runs from any subfolder).

### Landmarks modeled (M4)
Shaniwar Wada (fort: walls + battlements + bastions + gate), Lal Mahal (palace),
and temples: Dagdusheth Ganpati, Amruteshwar, Peshwe Ganesh, Tulshibaug Ram, Batatya Maruti.
Tip: `localhost:5190/?focus=shaniwar` jumps the camera to any landmark by name.
