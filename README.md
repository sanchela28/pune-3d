# 🚩 Pune in 3D — Central Pune (Shaniwar Wada / Kasba Peth)

A browser-based 3D model of central Pune, built from real open data.
Area: `W 73.853531, S 18.513267, E 73.857608, N 18.521487` (~430 m × 930 m).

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
# pune-3d
