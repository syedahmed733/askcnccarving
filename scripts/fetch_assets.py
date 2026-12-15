"""
Download the CC0 3D assets used by the visualizer room from Poly Haven.

Usage:  python scripts/fetch_assets.py   (then: npm run assets)
All Poly Haven assets are CC0 (public domain): https://polyhaven.com/license
The originals go to assets-src/, with a list of what was downloaded in assets-src/CREDITS.md.
scripts/optimize_assets.mjs turns them into the files the site loads, in public/assets/.
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets-src"
API = "https://api.polyhaven.com"
HEADERS = {"User-Agent": "united-arts-visualizer-asset-fetch"}

MODELS = [
    "coffee_table_round_01",
    "potted_plant_02",
    "potted_plant_04",
    "ceramic_vase_01",
    "ceramic_vase_03",
    "brass_vase_01",
]

# texture id -> maps to download
TEXTURES = {
    "marble_01": ["Diffuse", "Rough"],
    "smoked_walnut_veneer": ["Diffuse"],
    "wool_boucle": ["nor_gl"],
    "poly_wool_herringbone": ["nor_gl"],
}

HDRI = "lythwood_lounge"


def get_json(url: str):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS)) as r:
        return json.load(r)


def download(url: str, dest: Path) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        return dest.stat().st_size
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS)) as r:
        data = r.read()
    dest.write_bytes(data)
    return len(data)


def main():
    credits = ["# Third-party assets", "", "All assets below are CC0 from Poly Haven (https://polyhaven.com/license).", ""]
    total = 0

    for mid in MODELS:
        files = get_json(f"{API}/files/{mid}")
        gltf = files["gltf"]["1k"]["gltf"]
        base = OUT / "models" / mid
        total += download(gltf["url"], base / f"{mid}.gltf")
        for rel, info in gltf.get("include", {}).items():
            total += download(info["url"], base / rel)
        credits.append(f"- Model `{mid}`: https://polyhaven.com/a/{mid}")

    for tid, maps in TEXTURES.items():
        files = get_json(f"{API}/files/{tid}")
        for m in maps:
            entry = files[m]["1k"]["jpg"]
            total += download(entry["url"], OUT / "textures" / tid / f"{m.lower()}.jpg")
        credits.append(f"- Texture `{tid}`: https://polyhaven.com/a/{tid}")

    files = get_json(f"{API}/files/{HDRI}")
    total += download(files["hdri"]["1k"]["hdr"]["url"], OUT / "hdri" / f"{HDRI}_1k.hdr")
    credits.append(f"- HDRI `{HDRI}`: https://polyhaven.com/a/{HDRI}")

    (OUT / "CREDITS.md").write_text("\n".join(credits) + "\n", encoding="utf-8")
    print(f"done, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
