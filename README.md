# 🚩 Pune in 3D

An interactive 3D city explorer built with Three.js — explore real streets of Pune right in your browser. Walk through neighborhoods, drive on actual roads, watch traffic flow, and experience live weather and day-night cycles.

**Current area: Baner, Pune** (~1.3 km, 2,095 buildings)

---

## Features

- **Procedural textured buildings** — window grids, ground-floor shops, flat roofs, rooftop water tanks, 5 color palettes
- **Hand-modeled landmarks** — forts, temples, palaces with floating labels
- **4 navigation modes** — 🧭 Orbit · 🚶 Walk (3rd-person avatar, WASD + Shift to run) · 🚗 Drive (chase-cam car) · 🎬 City Tour (auto fly-through)
- **Mobile support** — on-screen thumb joystick for Walk & Drive on touch devices
- **Building collision** — wall-sliding physics in Walk & Drive modes
- **Day/Night cycle** — Live / Day / Evening / Night presets with city window-lights
- **Live weather** — real-time weather data (Open-Meteo, free/no-key) with rain particles
- **Ambient sound** — procedural audio (Web Audio API): city hum, wind, bird chirps, footsteps, engine, car honks with 🔊/🔇 toggle
- **City life** — birds, plane, kites, traffic cars on real roads, train on the rail line
- **Search** — find any place or landmark instantly
- **Hindi / English** — full Devanagari UI toggle
- **Share** — shareable URL with current view state
- **Graphics quality** — High / Medium / Low settings
- **Minimap** — 2D top-down overview
- **Satellite-style ground** — procedurally painted aerial terrain with roads, parks, water, building patches, and noise grain
- **Cinematic intro** — sweeping camera fly-in on page load with title overlay (skipped when using URL params)
- **Gradient sky** — instanced trees, reflective water bodies, parks
- **Seasonal events** — auto-detected Indian festivals: Diwali (diyas + string lights), Holi (color powder clouds), Monsoon (heavy rain + puddles), Republic/Independence Day (tricolor flags), Winter (fog + breath particles)
- **Visitor counter** — localStorage-based visit tracking with welcome-back toast, EN/HI labels

## Run it

```bash
npm install
npm run dev      # open the printed localhost URL
```

## Build for deploy

```bash
npm run build    # outputs to dist/  (static — host anywhere)
```

## Data sources

- **Buildings:** Google Open Buildings (footprints) — heights estimated from footprint area.
- **Roads / rail / water / parks / POIs:** OpenStreetMap via Overpass API.
- Processed into `public/city.json` by `scripts/build_city.py`.

## Switch to any Pune area

The scene is area-agnostic. To rebuild `city.json` for a different area:

```bash
# build_area.sh  W  S  E  N  "Area Name"   (W,E = longitude; S,N = latitude)
bash scripts/build_area.sh 73.780 18.553 73.792 18.564 "Baner — Pune"
```

Pick a bounding box at https://bboxfinder.com.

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

## URL options

| Parameter | Values | Example |
|---|---|---|
| `mode` | `walk`, `drive`, `tour` | `?mode=walk` |
| `time` | `live`, `day`, `evening`, `night` | `?time=night` |
| `lang` | `hi` | `?lang=hi` |
| `focus` | landmark name | `?focus=shaniwar` |
| `low` | `1` (street-level camera) | `?focus=shaniwar&low=1` |
| `touch` | `1` (force joystick on desktop) | `?touch=1` |

## Deploy

The `dist/` folder after `npm run build` is a complete static site — no backend needed.

**Netlify Drop (no account/git needed):**
1. Run `npm run build`
2. Go to https://app.netlify.com/drop
3. Drag the **`dist/`** folder onto the page — live URL instantly.

**Git auto-deploy:** Push to GitHub → connect to Netlify/Vercel — `netlify.toml` is already configured.

Also works on Vercel, GitHub Pages, and Cloudflare Pages.

## Project structure

```
src/
  main.js          — entry point, renderer, scene, camera, lights, animate loop
  buildings.js     — procedural textured building facades
  landmarks.js     — hand-modeled forts, temples, palaces
  environment.js   — sky dome, trees, night window-lights
  life.js          — birds, plane, kites, traffic, train
  navigation.js    — Orbit / Walk / Drive / City Tour modes
  character.js     — 3rd-person avatar with walk/run animation
  joystick.js      — mobile on-screen thumb joystick
  collision.js     — occupancy-grid building collision
  minimap.js       — 2D top-down minimap
  weather.js       — live weather + rain particles
  ui.js            — search, i18n, share, graphics quality
  sound.js         — procedural ambient audio (Web Audio API)
  seasons.js       — seasonal events (Diwali, Holi, Monsoon, etc.)
  visitors.js      — localStorage visitor counter
  ground.js        — satellite-style procedural ground texture
  intro.js         — cinematic camera fly-in on load
scripts/
  build_city.py    — builds public/city.json from data files
  build_area.sh    — one command to switch to any Pune area
public/
  city.json        — pre-built city data (committed, ready to use)
```

## Tech stack

- **Three.js** — 3D rendering
- **Vite** — build tool & dev server
- **Web Audio API** — procedural sound (no audio files)
- **Open-Meteo** — live weather (free, no API key)
- **OpenStreetMap / Overpass API** — roads, rails, water, parks, POIs
- **Google Open Buildings** — building footprints

## License

MIT
