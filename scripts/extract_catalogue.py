"""
Extract product images, visualizer textures and catalogue data from the
United Arts PDF catalogue.

Usage:  python scripts/extract_catalogue.py [path/to/catalogue.pdf]
Needs:  pip install pymupdf pillow numpy

Outputs
  public/catalogue/<product-id>/thumb.webp    slider/card thumbnail
  public/catalogue/<product-id>/image.webp    detail image (catalogue look)
  public/catalogue/<product-id>/alpha.webp    grill cut-out mask (white = material)
  public/catalogue/<product-id>/color.webp    colour texture (photo / acrylic designs)
  public/catalogue/<product-id>/normal.webp   relief normal map (photo designs)
  public/brand/logo.png                       logo from the catalogue header
  src/data/products.json                      product records (catalogue facts only)

Only facts printed in the catalogue are written to products.json: code,
category, source page. Sizes and thickness are left null on purpose.
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs" / "Mustafa.pdf"
OUT_DIR = ROOT / "public" / "catalogue"
DATA_FILE = ROOT / "src" / "data" / "products.json"
BRAND_DIR = ROOT / "public" / "brand"

# Product code prefix used on the website and in the catalogue PDF.
CODE_PREFIX = "ASK"
# Labels as printed in the PDF. "UA" is the prefix used in older copies of the catalogue.
LABEL_RE = re.compile(r"^(?:ASK|UA)\s*(\d{3,4})$")
HEADER_BOTTOM_PT = 125  # below the page header line and logo

# kind:
#   vector-grill    orange vector panels -> alpha mask
#   vector-acrylic  black/white vector strips -> alpha mask (black = cut-out)
#   photo-board     photo with close-up inset at top-right -> colour + normal
#   photo-panel     photo of a single carved panel -> colour + normal
#   photo-object    photo only, not used on surfaces
CATEGORIES = [
    # (first page, last page, category id, product name, material, kind, surfaces)
    (3, 4, "acrylic-grill-work", "Acrylic Grill Work", "Acrylic", "vector-acrylic", ["wall"]),
    (5, 6, "mdf-wave-boards", "MDF Wave Board", "MDF", "photo-board", ["wall"]),
    (7, 8, "mdf-3d-boards", "MDF 3D Board", "MDF", "photo-board", ["wall", "ceiling"]),
    (9, 36, "mdf-grill-boards", "MDF Grill Board", "MDF", "vector-grill", ["wall", "ceiling"]),
    (37, 37, "sandstone", "Sandstone Carving", "Sandstone", "photo-panel", ["wall"]),
    (38, 38, "3d-mirror-frames", "3D Mirror Frame", None, "photo-object", []),
]

# Preview-only tile sizes in metres. The catalogue has no dimensions, so these
# are display defaults (tileSizeSource = "preview-default"), not product data.
PREVIEW_TILE_HEIGHT_M = {
    "vector-grill": 2.4,
    "vector-acrylic": 2.4,
    "photo-board": 1.2,
    "photo-panel": 1.2,
}

TEXTURE_LONG_SIDE = 1024
DETAIL_LONG_SIDE = 900
THUMB_LONG_SIDE = 360


# --------------------------------------------------------------------------- helpers

def find_labels(page: pymupdf.Page) -> list[tuple[str, pymupdf.Rect]]:
    labels = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            text = " ".join(s["text"] for s in line["spans"]).strip()
            m = LABEL_RE.match(text)
            if m:
                labels.append((m.group(1), pymupdf.Rect(line["bbox"])))
    return labels


def render(page: pymupdf.Page, clip: pymupdf.Rect, zoom: float) -> np.ndarray:
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=clip, alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    return arr[:, :, :3].copy()


def search_windows(labels, page_rect):
    """For each label, the region above it (down to the label, up to the item above)."""
    windows = {}
    centers = sorted({round((r.x0 + r.x1) / 2) for _, r in labels})
    gaps = [b - a for a, b in zip(centers, centers[1:]) if b - a > 20]
    col_w = min(gaps) if gaps else page_rect.width
    for code, r in labels:
        cx = (r.x0 + r.x1) / 2
        above = [
            o.y1 for c, o in labels
            if c != code and abs((o.x0 + o.x1) / 2 - cx) < col_w / 2 and o.y1 < r.y0
        ]
        top = max(above) + 2 if above else HEADER_BOTTOM_PT
        windows[code] = pymupdf.Rect(cx - col_w / 2 + 2, top, cx + col_w / 2 - 2, r.y0 - 1)
    return windows


def mask_bbox(mask: np.ndarray, min_fraction: float = 0.02):
    rows = np.where(mask.mean(axis=1) > min_fraction)[0]
    cols = np.where(mask.mean(axis=0) > min_fraction)[0]
    if len(rows) == 0 or len(cols) == 0:
        return None
    return cols[0], rows[0], cols[-1] + 1, rows[-1] + 1


def orange_mask(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[..., i].astype(np.int16) for i in range(3))
    return (r - b) > 90


def dark_mask(rgb: np.ndarray) -> np.ndarray:
    return rgb.mean(axis=2) < 200


def resize_long(img: Image.Image, long_side: int) -> Image.Image:
    w, h = img.size
    s = long_side / max(w, h)
    if s >= 1:
        return img
    return img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)


def save_webp(img: Image.Image, path: Path, quality: int = 85) -> None:
    img.save(path, "WEBP", quality=quality, method=6)


def box_blur(a: np.ndarray, radius: int) -> np.ndarray:
    if radius < 1:
        return a
    k = 2 * radius + 1
    p = np.pad(a, radius, mode="edge")
    c = np.cumsum(np.cumsum(p, axis=0), axis=1)
    c = np.pad(c, ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def normal_map(rgb: np.ndarray, strength: float = 4.0, blur: int = 1) -> Image.Image:
    """Approximate relief normal map from image brightness (lighter = raised)."""
    h = rgb.astype(np.float32).mean(axis=2) / 255.0
    h = box_blur(h, blur)
    dy, dx = np.gradient(h)
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(h)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    n = np.stack([nx, ny, nz], axis=2) / length[..., None]
    return Image.fromarray(((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8))


# --------------------------------------------------------------------------- extractors

def extract_vector(page, code, window, kind, out: Path):
    """Locate a vector panel inside its window, render it at texture resolution."""
    zoom_probe = 2.0
    probe = render(page, window, zoom_probe)
    mask = orange_mask(probe) if kind == "vector-grill" else dark_mask(probe)
    bb = mask_bbox(mask)
    if bb is None:
        raise RuntimeError(f"{CODE_PREFIX} {code}: no panel found on page {page.number + 1}")
    x0, y0, x1, y1 = (v / zoom_probe for v in bb)
    rect = pymupdf.Rect(window.x0 + x0, window.y0 + y0, window.x0 + x1, window.y0 + y1)

    zoom = TEXTURE_LONG_SIDE / max(rect.width, rect.height)
    rgb = render(page, rect, zoom)
    catalogue_img = Image.fromarray(rgb)
    save_webp(resize_long(catalogue_img, DETAIL_LONG_SIDE), out / "image.webp")
    save_webp(resize_long(catalogue_img, THUMB_LONG_SIDE), out / "thumb.webp")

    if kind == "vector-grill":
        # Orange = board material, white = cut-out.
        r, b = rgb[..., 0].astype(np.float32), rgb[..., 2].astype(np.float32)
        alpha = ((r - b - 40) / 110).clip(0, 1)
    else:
        # Acrylic strips: white = acrylic sheet, black motifs = cut-outs.
        alpha = ((rgb.mean(axis=2).astype(np.float32) - 70) / 110).clip(0, 1)
    save_webp(Image.fromarray((alpha * 255).astype(np.uint8), "L"), out / "alpha.webp", 90)
    return rect, rgb.shape[1] / rgb.shape[0], {"alpha": "alpha.webp"}


def crop_board(rgb: np.ndarray) -> np.ndarray:
    """
    Board photos are drawn with a soft mask: a coloured board plus a close-up
    inset at the top-right, on the page background. Keep only the board, below
    the inset.
    """
    sat = rgb.max(axis=2).astype(np.int16) - rgb.min(axis=2).astype(np.int16) > 35
    h = sat.shape[0]
    lower = sat[h // 2:, :]
    cols = np.where(lower.mean(axis=0) > 0.9)[0]
    x0, x1 = cols[0], cols[-1] + 1
    rows = np.where(sat[:, x0:x1].mean(axis=1) > 0.9)[0]
    y0, y1 = rows[0], rows[-1] + 1
    # The inset overlaps roughly the top fifth of the board.
    y0 = y0 + int((y1 - y0) * 0.24)
    return rgb[y0:y1, x0:x1, :]


def extract_photo(page, code, labels_rect, kind, out: Path):
    """Find the photo directly above the label, render it, build colour + normal maps."""
    best = None
    for img in page.get_images(full=True):
        for r in page.get_image_rects(img[0]):
            cx = (r.x0 + r.x1) / 2
            if r.x0 - 5 <= (labels_rect.x0 + labels_rect.x1) / 2 <= r.x1 + 5 and r.y1 <= labels_rect.y0 + 5:
                d = labels_rect.y0 - r.y1
                if best is None or d < best[0]:
                    best = (d, r)
    if best is None:
        raise RuntimeError(f"{CODE_PREFIX} {code}: no photo found above label on page {page.number + 1}")
    rect = best[1]
    zoom = 2.0
    rgb = render(page, rect, zoom)
    img = Image.fromarray(rgb)
    save_webp(resize_long(img, DETAIL_LONG_SIDE), out / "image.webp")
    save_webp(resize_long(img, THUMB_LONG_SIDE), out / "thumb.webp")

    if kind == "photo-object":
        return rect, rgb.shape[1] / rgb.shape[0], {}

    tex = rgb
    if kind == "photo-board":
        tex = crop_board(rgb)
    # Trim a thin border so photo edges do not show as lines between tiles.
    m = 3
    tex = tex[m:-m, m:-m, :]
    save_webp(Image.fromarray(tex), out / "color.webp", 90)
    save_webp(normal_map(tex, strength=5.0 if kind == "photo-board" else 3.0), out / "normal.webp", 90)
    return rect, tex.shape[1] / tex.shape[0], {"color": "color.webp", "normal": "normal.webp"}


def extract_logo(doc):
    page = doc[2]
    clip = pymupdf.Rect(page.rect.width - 110, 40, page.rect.width - 20, 125)
    probe = render(page, clip, 2.0)
    r, g, b = (probe[..., i].astype(np.int16) for i in range(3))
    bb = mask_bbox((b - r) > 60, 0.01)
    if bb is None:
        return
    x0, y0, x1, y1 = (v / 2.0 for v in bb)
    rect = pymupdf.Rect(clip.x0 + x0 - 1, clip.y0 + y0 - 1, clip.x0 + x1 + 1, clip.y0 + y1 + 1)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(8, 8), clip=rect, alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3]
    # White background -> transparent.
    alpha = (255 - arr.min(axis=2)).astype(np.float32)
    alpha = (alpha / 60).clip(0, 1) * 255
    rgba = np.dstack([arr, alpha.astype(np.uint8)])
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, "RGBA").save(BRAND_DIR / "logo.png", optimize=True)


# --------------------------------------------------------------------------- main

def main():
    doc = pymupdf.open(PDF)
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True)

    products = []
    for first, last, cat_id, name, material, kind, surfaces in CATEGORIES:
        for pno in range(first, last + 1):
            page = doc[pno - 1]
            labels = find_labels(page)
            windows = search_windows(labels, page.rect)
            for code, lrect in sorted(labels, key=lambda l: int(l[0])):
                pid = f"{CODE_PREFIX}-{code}"
                out = OUT_DIR / pid
                out.mkdir(parents=True, exist_ok=True)
                if kind.startswith("vector"):
                    _, aspect, tex = extract_vector(page, code, windows[code], kind, out)
                else:
                    _, aspect, tex = extract_photo(page, code, lrect, kind, out)

                design = None
                if tex:
                    tile_h = PREVIEW_TILE_HEIGHT_M[kind]
                    if kind == "vector-grill" and aspect > 0.8:
                        tile_h = 1.2  # square artwork panels (ASK 5001+)
                    if kind == "photo-panel" and aspect > 0.8:
                        tile_h = 0.6
                    base = f"/catalogue/{pid}/"
                    design = {
                        "kind": "grill" if kind.startswith("vector") else "relief",
                        **{k: base + v for k, v in tex.items()},
                        "tileSize": {"width": round(tile_h * aspect, 3), "height": tile_h},
                        "tileSizeSource": "preview-default",
                    }

                products.append({
                    "id": pid,
                    "code": f"{CODE_PREFIX} {code}",
                    "name": name,
                    "categoryId": cat_id,
                    "material": material,
                    "description": None,
                    "sizes": None,
                    "thickness": None,
                    "customizable": True if cat_id == "sandstone" else None,
                    "image": f"/catalogue/{pid}/image.webp",
                    "thumb": f"/catalogue/{pid}/thumb.webp",
                    "imageAspect": round(aspect, 4),
                    "design": design,
                    "surfaces": surfaces if design else [],
                    "verified": False,
                    "source": {"catalogue": PDF.name, "page": pno},
                })
                print(f"p{pno:02d} {pid:8s} {cat_id:20s} aspect={aspect:.2f}")

    extract_logo(doc)
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(json.dumps(products, indent=2) + "\n", encoding="utf-8")
    print(f"\n{len(products)} products written to {DATA_FILE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
