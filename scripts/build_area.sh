#!/usr/bin/env bash
# Build city.json for any Pune box.
# Usage: build_area.sh W S E N "Area Name"
#   (W,E = longitude ; S,N = latitude)
set -euo pipefail

W="$1"; S="$2"; E="$3"; N="$4"; NAME="${5:-Pune}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$HERE")"
SRC="/home/nexapp/Downloads/pune_pcmc_buildings.csv.gz"
UA="pune-3d-map/1.0 (OSM data fetch)"
OV="https://overpass-api.de/api/interpreter"

echo "== Area: $NAME  box W=$W S=$S E=$E N=$N =="
mkdir -p "$ROOT/data"

echo "-- 1/4 filtering buildings --"
gzip -dc "$SRC" | awk -F',' -v s="$S" -v w="$W" -v n="$N" -v e="$E" \
  'NR==1 || ($1>=s && $1<=n && $2>=w && $2<=e)' > "$ROOT/data/buildings_box.csv"
echo "   buildings: $(($(wc -l < "$ROOT/data/buildings_box.csv") - 1))"

echo "-- 2/4 fetching OSM (roads/water/parks/POIs) --"
cat > "$HERE/overpass_query.txt" <<EOF
[out:json][timeout:90];
(
  way["highway"]($S,$W,$N,$E);
  way["railway"]($S,$W,$N,$E);
  way["natural"="water"]($S,$W,$N,$E);
  way["waterway"]($S,$W,$N,$E);
  way["leisure"]($S,$W,$N,$E);
  way["landuse"]($S,$W,$N,$E);
  node["amenity"]($S,$W,$N,$E);
  node["tourism"]($S,$W,$N,$E);
  node["historic"]($S,$W,$N,$E);
  node["shop"]($S,$W,$N,$E);
);
out geom;
EOF
curl -s -H "User-Agent: $UA" --data-urlencode "data@$HERE/overpass_query.txt" "$OV" -o "$HERE/osm_raw.json"

echo "-- 3/4 fetching OSM landmarks (forts/temples/attractions) --"
cat > "$HERE/landmarks_query.txt" <<EOF
[out:json][timeout:90];
(
  way["historic"]($S,$W,$N,$E);
  way["tourism"]($S,$W,$N,$E);
  way["amenity"="place_of_worship"]($S,$W,$N,$E);
);
out geom;
EOF
curl -s -H "User-Agent: $UA" --data-urlencode "data@$HERE/landmarks_query.txt" "$OV" -o "$HERE/landmarks_raw.json"

echo "-- 4/4 building city.json --"
AREA_NAME="$NAME" python3 -I "$HERE/build_city.py" "$W" "$S" "$E" "$N"
echo "== done =="
