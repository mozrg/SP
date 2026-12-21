"""Slice the in-game base map into 512x512 tiles for three zoom levels.

Run: python scripts/build-tiles.py
Source: scripts/source/silvernia-6144.webp
Output: public/map/tiles/{z}/{x}/{y}.webp
CRS.Simple has its pixel origin at the bottom-left corner, so tile rows have
negative Leaflet y coordinates: y runs from -rows to -1 (row 0 is the top row).
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "scripts" / "source" / "silvernia-6144.webp"
OUT = ROOT / "public" / "map" / "tiles"
TILE = 512

image = Image.open(SOURCE).convert("RGB")
src_w, src_h = image.size
assert (src_w, src_h) == (6144, 4096), f"unexpected source size: {image.size}"

total = 0
for z in range(3):
    cols = 3 * (2**z)
    rows = 2 * (2**z)
    crop_w = src_w / cols
    crop_h = src_h / rows
    for x in range(cols):
        for row in range(rows):
            leaflet_y = row - rows
            box = (
                round(x * crop_w),
                round(row * crop_h),
                round((x + 1) * crop_w),
                round((row + 1) * crop_h),
            )
            tile = image.crop(box)
            if tile.size != (TILE, TILE):
                tile = tile.resize((TILE, TILE), Image.Resampling.LANCZOS)
            target = OUT / str(z) / str(x) / f"{leaflet_y}.webp"
            target.parent.mkdir(parents=True, exist_ok=True)
            tile.save(target, "WEBP", quality=88, method=6)
            total += target.stat().st_size
    print(f"z={z}: {cols}x{rows} = {cols * rows} tiles")

print(f"Done: {total / 1024 / 1024:.2f} MB in {OUT}")
