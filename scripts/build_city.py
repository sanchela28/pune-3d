#!/usr/bin/env python3
"""Build city.json for the Central Pune (Shaniwar Wada) 3D MVP.
Inputs : public/buildings_box.csv  (Google Open Buildings footprints)
         scripts/osm_raw.json      (Overpass: roads/rail/water/parks/POIs)
Output : public/city.json
Projects lon/lat -> local meters (equirectangular around box centre),
estimates building heights (Open Buildings has none)."""
import json, re, math, random, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BLD  = os.path.join(ROOT, 'data', 'buildings_box.csv')
OSM  = os.path.join(HERE, 'osm_raw.json')
OUT  = os.path.join(ROOT, 'public', 'city.json')

# box (W,S,E,N) — overridable:  build_city.py W S E N
if len(sys.argv) >= 5:
    W, S, E, N = map(float, sys.argv[1:5])
else:
    W, S, E, N = 73.853531, 18.513267, 73.857608, 18.521487
AREA_NAME = os.environ.get('AREA_NAME', 'Central Pune — Shaniwar Wada')
LON0, LAT0 = (W + E) / 2, (S + N) / 2
M_LAT = 111320.0
M_LON = 111320.0 * math.cos(math.radians(LAT0))

def proj(lon, lat):
    x = (lon - LON0) * M_LON
    z = -(lat - LAT0) * M_LAT   # north = -z (into screen)
    return [round(x, 2), round(z, 2)]

random.seed(42)

def est_height(area):
    """Estimate building height (m) from footprint area — central Pune old city."""
    if area < 40:   floors = 2
    elif area < 90: floors = 3
    elif area < 180: floors = 4
    elif area < 400: floors = 5
    elif area < 800: floors = 6
    else:            floors = 8
    floors += random.choice([-1, 0, 0, 1])  # variety
    floors = max(1, floors)
    return round(floors * 3.2, 1)

# ---- buildings ----
pair_re = re.compile(r'(-?\d+\.\d+)\s+(-?\d+\.\d+)')
buildings = []
with open(BLD) as f:
    next(f)  # header
    for line in f:
        try:
            area = float(line.split(',')[2])
        except Exception:
            area = 80.0
        # geometry is the quoted field containing POLYGON/MULTIPOLYGON
        geom = next((p for p in line.split('"') if 'POLYGON' in p), '')
        ring = [proj(float(lon), float(lat)) for lon, lat in pair_re.findall(geom)]
        if len(ring) >= 4:
            if ring[0] == ring[-1]:
                ring = ring[:-1]
            buildings.append({'f': ring, 'h': est_height(area)})

# ---- OSM ----
osm = json.load(open(OSM))
roads, rails, water, parks, pois = [], [], [], [], []
ROAD_W = {'trunk':14,'trunk_link':8,'primary':12,'secondary':10,'tertiary':8,
          'residential':6,'living_street':5,'service':4,'unclassified':6,
          'footway':2.5,'path':2,'steps':2,'corridor':2,'pedestrian':5}
for el in osm.get('elements', []):
    tags = el.get('tags', {})
    if el['type'] == 'way' and 'geometry' in el:
        pts = [proj(p['lon'], p['lat']) for p in el['geometry']]
        if 'highway' in tags:
            roads.append({'pts': pts, 'w': ROAD_W.get(tags['highway'], 5),
                          't': tags['highway']})
        elif 'railway' in tags:
            rails.append({'pts': pts})
        elif tags.get('natural') == 'water' or 'waterway' in tags:
            water.append({'pts': pts})
        elif tags.get('leisure') in ('park', 'garden', 'playground') or \
             tags.get('landuse') in ('grass', 'recreation_ground'):
            parks.append({'pts': pts})
    elif el['type'] == 'node' and tags.get('name'):
        kind = (tags.get('historic') or tags.get('tourism') or
                tags.get('amenity') or tags.get('shop') or 'poi')
        x, z = proj(el['lon'], el['lat'])
        pois.append({'n': tags['name'], 'k': kind, 'x': x, 'z': z})

# ---- landmarks (hand-modeled) ----
LMK = os.path.join(HERE, 'landmarks_raw.json')
landmarks = []
def centroid(poly):
    n = len(poly)
    return [round(sum(p[0] for p in poly)/n, 2), round(sum(p[1] for p in poly)/n, 2)]
def pip(pt, poly):  # point in polygon (ray cast)
    x, z = pt; inside = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, zi = poly[i]; xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj-xi)*(z-zi)/(zj-zi+1e-12)+xi):
            inside = not inside
        j = i
    return inside

if os.path.exists(LMK):
    seen = {}
    for el in json.load(open(LMK)).get('elements', []):
        if el.get('type') != 'way' or 'geometry' not in el:
            continue
        tags = el.get('tags', {}); name = tags.get('name')
        if not name or len(el['geometry']) < 3:
            continue
        hist = tags.get('historic', ''); tour = tags.get('tourism', '')
        if hist in ('fort', 'castle') or 'castle' in (hist, tour):
            kind = 'fort'
        elif 'lal mahal' in name.lower():
            kind = 'palace'
        elif tags.get('amenity') == 'place_of_worship' or hist == 'temple':
            kind = 'temple'
        else:
            kind = 'monument'
        poly = [proj(p['lon'], p['lat']) for p in el['geometry']]
        if poly[0] == poly[-1]:
            poly = poly[:-1]
        key = name.strip().lower()
        if key not in seen or len(poly) > len(seen[key]['poly']):
            seen[key] = {'name': name, 'type': kind, 'poly': poly, 'c': centroid(poly)}
    landmarks = list(seen.values())

# remove generic buildings sitting inside large landmarks (fort/palace courtyards)
big = [lm['poly'] for lm in landmarks if lm['type'] in ('fort', 'palace')]
if big:
    kept = []
    for bd in buildings:
        cx_ = sum(p[0] for p in bd['f'])/len(bd['f'])
        cz_ = sum(p[1] for p in bd['f'])/len(bd['f'])
        if any(pip((cx_, cz_), poly) for poly in big):
            continue
        kept.append(bd)
    buildings = kept

# bounds
allx = [p[0] for b in buildings for p in b['f']]
allz = [p[1] for b in buildings for p in b['f']]
bounds = {'minx': min(allx), 'maxx': max(allx), 'minz': min(allz), 'maxz': max(allz)}

city = {
    'meta': {'name': AREA_NAME, 'lon0': LON0, 'lat0': LAT0,
             'box': [W, S, E, N], 'bounds': bounds,
             'counts': {'buildings': len(buildings), 'roads': len(roads),
                        'rails': len(rails), 'water': len(water),
                        'parks': len(parks), 'pois': len(pois)}},
    'buildings': buildings, 'roads': roads, 'rails': rails,
    'water': water, 'parks': parks, 'pois': pois, 'landmarks': landmarks,
}
city['meta']['counts']['landmarks'] = len(landmarks)
json.dump(city, open(OUT, 'w'), separators=(',', ':'))
sz = os.path.getsize(OUT) / 1024
print('city.json written: %.0f KB' % sz)
print('counts:', json.dumps(city['meta']['counts']))
print('bounds (m):', json.dumps({k: round(v) for k, v in bounds.items()}))
print('named POIs:', len(pois))
print('landmarks:', [(lm['name'], lm['type'], len(lm['poly'])) for lm in landmarks])
