#!/usr/bin/env python3
"""Build city.json for FULL Pune + PCMC (~25 km × 25 km).
Reads the 102 MB csv.gz directly, filters buildings by area,
simplifies to bounding boxes, fetches OSM infrastructure.
Output: public/city.json (optimized for browser rendering)."""
import json, re, math, random, os, sys, gzip, urllib.request, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC  = '/home/nexapp/Downloads/pune_pcmc_buildings.csv.gz'
OUT  = os.path.join(ROOT, 'public', 'city.json')

# Full Pune + PCMC bounding box
W, S, E, N = 73.72, 18.43, 73.98, 18.66
AREA_NAME = 'Pune + PCMC'
MIN_AREA = 200  # sq metres — keeps ~124K buildings

LON0, LAT0 = (W + E) / 2, (S + N) / 2
M_LAT = 111320.0
M_LON = 111320.0 * math.cos(math.radians(LAT0))

def proj(lon, lat):
    x = (lon - LON0) * M_LON
    z = -(lat - LAT0) * M_LAT
    return [round(x, 1), round(z, 1)]

random.seed(42)

def est_height(area):
    if area < 60:   floors = 2
    elif area < 120: floors = 3
    elif area < 250: floors = 4
    elif area < 500: floors = 5
    elif area < 1000: floors = 7
    elif area < 3000: floors = 10
    else:            floors = 14
    floors += random.choice([-1, 0, 0, 0, 1])
    return round(max(1, floors) * 3.2, 1)

# ---- 1. BUILDINGS from csv.gz ----
print(f'-- 1/3 reading buildings from {SRC} (min area {MIN_AREA} m²) --')
pair_re = re.compile(r'(-?\d+\.\d+)\s+(-?\d+\.\d+)')
buildings = []
skipped = 0

with gzip.open(SRC, 'rt') as f:
    next(f)  # header
    for line in f:
        parts = line.split(',')
        try:
            lat, lon = float(parts[0]), float(parts[1])
        except (ValueError, IndexError):
            continue
        if not (S <= lat <= N and W <= lon <= E):
            continue
        try:
            area = float(parts[2])
        except (ValueError, IndexError):
            area = 80.0
        if area < MIN_AREA:
            skipped += 1
            continue

        geom = next((p for p in line.split('"') if 'POLYGON' in p), '')
        coords = pair_re.findall(geom)
        if len(coords) < 3:
            continue

        # bounding box of the polygon → simplified rectangle
        lons = [float(c[0]) for c in coords]
        lats = [float(c[1]) for c in coords]
        min_lon, max_lon = min(lons), max(lons)
        min_lat, max_lat = min(lats), max(lats)

        cx, cz = proj((min_lon + max_lon) / 2, (min_lat + max_lat) / 2)
        w = round((max_lon - min_lon) * M_LON, 1)
        d = round((max_lat - min_lat) * M_LAT, 1)
        w = max(3, w)
        d = max(3, d)
        h = est_height(area)

        buildings.append([cx, cz, w, d, h])

print(f'   kept: {len(buildings)}, skipped: {skipped}')

# ---- 2. OSM DATA (roads, rails, water, parks, POIs, landmarks) ----
print('-- 2/3 fetching OSM data (major infrastructure) --')

# query for major roads only (skip footways, service roads for full city)
osm_query = f"""[out:json][timeout:180];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential)"]({S},{W},{N},{E});
  way["railway"~"^(rail|light_rail|subway)"]({S},{W},{N},{E});
  way["natural"="water"]({S},{W},{N},{E});
  way["waterway"~"^(river|canal|stream)"]({S},{W},{N},{E});
  way["leisure"~"^(park|garden)"]({S},{W},{N},{E});
  way["landuse"~"^(grass|recreation_ground)"]({S},{W},{N},{E});
  way["aeroway"~"^(runway|taxiway)"]({S},{W},{N},{E});
  node["amenity"~"^(place_of_worship|hospital|university|college|school)"]({S},{W},{N},{E});
  node["tourism"]({S},{W},{N},{E});
  node["historic"]({S},{W},{N},{E});
  node["aeroway"="aerodrome"]({S},{W},{N},{E});
  node["railway"="station"]({S},{W},{N},{E});
  way["historic"]({S},{W},{N},{E});
  way["tourism"]({S},{W},{N},{E});
  way["amenity"="place_of_worship"]({S},{W},{N},{E});
);
out geom;"""

osm_url = 'https://overpass-api.de/api/interpreter'
req = urllib.request.Request(osm_url,
    data=urllib.parse.urlencode({'data': osm_query}).encode(),
    headers={'User-Agent': 'pune-3d-map/2.0 (full city build)'})

try:
    with urllib.request.urlopen(req, timeout=240) as resp:
        osm = json.loads(resp.read())
    print(f'   OSM elements: {len(osm.get("elements", []))}')
except Exception as e:
    print(f'   OSM fetch failed: {e} — using empty data')
    osm = {'elements': []}

# ---- parse OSM ----
roads, rails, water, parks, pois, runways = [], [], [], [], [], []
landmarks = []

ROAD_W = {'motorway':16, 'trunk':14, 'trunk_link':8, 'primary':12,
           'secondary':10, 'tertiary':8, 'residential':5, 'unclassified':5}

seen_lmk = {}

for el in osm.get('elements', []):
    tags = el.get('tags', {})
    if el['type'] == 'way' and 'geometry' in el:
        pts = [proj(p['lon'], p['lat']) for p in el['geometry']]
        if len(pts) < 2:
            continue

        if 'highway' in tags:
            hw = tags['highway']
            roads.append({'pts': pts, 'w': ROAD_W.get(hw, 5), 't': hw})
        elif 'railway' in tags:
            rails.append({'pts': pts})
        elif tags.get('aeroway') in ('runway', 'taxiway'):
            runways.append({'pts': pts, 'w': 45 if tags['aeroway'] == 'runway' else 15})
        elif tags.get('natural') == 'water' or 'waterway' in tags:
            water.append({'pts': pts})
        elif tags.get('leisure') in ('park', 'garden') or \
             tags.get('landuse') in ('grass', 'recreation_ground'):
            parks.append({'pts': pts})

        # landmarks from ways
        name = tags.get('name')
        if name and len(pts) >= 3:
            hist = tags.get('historic', '')
            tour = tags.get('tourism', '')
            amenity = tags.get('amenity', '')
            if hist in ('fort', 'castle') or 'castle' in (hist, tour):
                kind = 'fort'
            elif amenity == 'place_of_worship' or hist == 'temple':
                kind = 'temple'
            elif hist or tour:
                kind = 'monument'
            else:
                continue
            key = name.strip().lower()
            n = len(pts)
            c = [round(sum(p[0] for p in pts)/n, 1), round(sum(p[1] for p in pts)/n, 1)]
            if key not in seen_lmk or len(pts) > len(seen_lmk[key].get('poly', [])):
                seen_lmk[key] = {'name': name, 'type': kind, 'poly': pts, 'c': c}

    elif el['type'] == 'node' and tags.get('name'):
        kind = (tags.get('historic') or tags.get('tourism') or
                tags.get('amenity') or tags.get('railway') or
                tags.get('aeroway') or 'poi')
        x, z = proj(el['lon'], el['lat'])
        pois.append({'n': tags['name'], 'k': kind, 'x': x, 'z': z})

landmarks = list(seen_lmk.values())

# ---- 3. BUILD CITY.JSON ----
print('-- 3/3 building city.json --')

allx = [b[0] for b in buildings]
allz = [b[1] for b in buildings]
bounds = {'minx': min(allx), 'maxx': max(allx), 'minz': min(allz), 'maxz': max(allz)}

city = {
    'meta': {
        'name': AREA_NAME,
        'lon0': LON0, 'lat0': LAT0,
        'box': [W, S, E, N],
        'bounds': bounds,
        'full_city': True,
        'counts': {
            'buildings': len(buildings), 'roads': len(roads),
            'rails': len(rails), 'water': len(water),
            'parks': len(parks), 'pois': len(pois),
            'landmarks': len(landmarks), 'runways': len(runways),
        },
    },
    'buildings': buildings,
    'roads': roads, 'rails': rails, 'runways': runways,
    'water': water, 'parks': parks,
    'pois': pois, 'landmarks': landmarks,
}

json.dump(city, open(OUT, 'w'), separators=(',', ':'))
sz = os.path.getsize(OUT) / (1024 * 1024)
print(f'city.json written: {sz:.1f} MB')
print(f'counts: {json.dumps(city["meta"]["counts"])}')
print(f'bounds (m): x=[{bounds["minx"]:.0f}, {bounds["maxx"]:.0f}] z=[{bounds["minz"]:.0f}, {bounds["maxz"]:.0f}]')
print(f'landmarks: {len(landmarks)}')
for lm in landmarks[:20]:
    print(f'  - {lm["name"]} ({lm["type"]})')
