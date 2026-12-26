#!/usr/bin/env python3
"""Build a clipped, local-metre Cumilla map dataset from cached OSM + BBS/HDX data."""
import json, math, os, sys, zipfile
from pathlib import Path

OSM_PATH = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cumilla_city_osm.json")
BOUNDARY_ZIP = Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/bgd_admin_boundaries.geojson.zip")
OUT_PATH = Path(sys.argv[3] if len(sys.argv) > 3 else Path(__file__).resolve().parents[1] / "Data/CumillaCityMap.json")
ANCHOR_LAT, ANCHOR_LON = 23.4615392, 91.1811161

with zipfile.ZipFile(BOUNDARY_ZIP) as zf:
    admin = json.load(zf.open("bgd_admin3.geojson"))
feature = next(f for f in admin["features"] if f.get("properties", {}).get("adm3_name") == "Cumilla City Corporation")
geom = feature["geometry"]
# Each polygon is [outer ring, hole...]. OSM and GeoJSON coordinates are lon,lat.
polygons = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]

def inside_ring(lon, lat, ring):
    inside = False
    j = len(ring) - 1
    for i, (xi, yi) in enumerate(ring):
        xj, yj = ring[j]
        if ((yi > lat) != (yj > lat)) and lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-30) + xi:
            inside = not inside
        j = i
    return inside

def inside(lon, lat):
    for poly in polygons:
        if inside_ring(lon, lat, poly[0]) and not any(inside_ring(lon, lat, hole) for hole in poly[1:]):
            return True
    return False

# Local equirectangular projection (metres); city extent is small enough for this map.
COS = math.cos(math.radians(ANCHOR_LAT))
def project(lon, lat):
    return [round((lon - ANCHOR_LON) * 111320.0 * COS, 1), round(-(lat - ANCHOR_LAT) * 111320.0, 1)]

def clip_line(coords):
    """Keep line sections inside polygon, bisecting in/out transitions to the boundary."""
    if len(coords) < 2: return []
    parts, current = [], []
    prev = coords[0]; prev_in = inside(prev["lon"], prev["lat"])
    if prev_in: current = [project(prev["lon"], prev["lat"])]
    for cur in coords[1:]:
        cur_in = inside(cur["lon"], cur["lat"])
        if cur_in != prev_in:
            lo, hi = 0.0, 1.0
            for _ in range(24):
                t = (lo + hi) / 2
                test = {"lon": prev["lon"] + (cur["lon"] - prev["lon"]) * t, "lat": prev["lat"] + (cur["lat"] - prev["lat"]) * t}
                if inside(test["lon"], test["lat"]) == prev_in: lo = t
                else: hi = t
            t = (lo + hi) / 2
            edge = project(prev["lon"] + (cur["lon"] - prev["lon"]) * t, prev["lat"] + (cur["lat"] - prev["lat"]) * t)
            if prev_in:
                current.append(edge)
                if len(current) > 1: parts.append(current)
                current = []
            else:
                current = [edge, project(cur["lon"], cur["lat"])]
        elif cur_in:
            current.append(project(cur["lon"], cur["lat"]))
        prev, prev_in = cur, cur_in
    if len(current) > 1: parts.append(current)
    return parts

osm = json.load(OSM_PATH.open())
roads, waters, land = [], [], []
buildings = []
for e in osm.get("elements", []):
    if e.get("type") != "way": continue
    tags = e.get("tags", {})
    if "highway" in tags:
        line = [{"lon": p["lon"], "lat": p["lat"]} for p in e.get("geometry", [])]
        for part in clip_line(line):
            roads.append({"kind": tags["highway"], "name": tags.get("name:en", tags.get("name", "")), "points": part})
    if "waterway" in tags or tags.get("natural") == "water":
        line = [{"lon": p["lon"], "lat": p["lat"]} for p in e.get("geometry", [])]
        for part in clip_line(line):
            waters.append({"kind": tags.get("waterway", "water"), "name": tags.get("name:en", tags.get("name", "")), "points": part})
    if "landuse" in tags:
        line = [{"lon": p["lon"], "lat": p["lat"]} for p in e.get("geometry", [])]
        for part in clip_line(line):
            land.append({"kind": tags["landuse"], "points": part})
    if "building" in tags:
        c = e.get("center")
        if c and inside(c["lon"], c["lat"]):
            # The extract requested building centers only. Footprints are intentionally
            # conservative visual placeholders, not OSM-measured building dimensions.
            seed = int(e["id"])
            base = 9.0 if tags.get("building") in ("house", "residential", "yes") else 13.0
            width = base + (seed % 51) / 10.0
            depth = base * 0.78 + ((seed // 7) % 51) / 10.0
            buildings.append([*project(c["lon"], c["lat"]), round(width, 1), round(depth, 1)])

boundary_out = []
for poly in polygons:
    rings = []
    for ring in poly:
        rings.append([project(lon, lat) for lon, lat in ring])
    boundary_out.append(rings)

# Simplify only the administrative boundary for rendering; retain all OSM road/water vertices.
def simplify(points, tolerance=8.0):
    if len(points) < 3: return points
    keep = [points[0]]; last = points[0]
    for p in points[1:-1]:
        if math.hypot(p[0]-last[0], p[1]-last[1]) >= tolerance:
            keep.append(p); last = p
    keep.append(points[-1]); return keep
boundary_out = [[simplify(r) for r in poly] for poly in boundary_out]

result = {
    "meta": {"source": "OpenStreetMap contributors", "osm_timestamp": osm.get("osm3s", {}).get("timestamp_osm_base", "unknown"), "boundary": "Cumilla City Corporation (BBS admin3; HDX/OCHA COD-AB-BGD)", "boundary_pcode": feature["properties"].get("adm3_pcode"), "boundary_area_sqkm": feature["properties"].get("area_sqkm"), "projection": "local equirectangular metres; +X east, +Z south", "anchor": [ANCHOR_LAT, ANCHOR_LON]},
    "boundary": boundary_out, "roads": roads, "water": waters, "landuse": land, "buildings": buildings
}
OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
with OUT_PATH.open("w") as f: json.dump(result, f, separators=(",", ":"), ensure_ascii=False)
print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes)")
print(f"Road parts: {len(roads):,}; water parts: {len(waters):,}; landuse parts: {len(land):,}; buildings: {len(buildings):,}; polygon parts: {len(boundary_out)}")
