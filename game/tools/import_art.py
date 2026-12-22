# Author: Karl Bien Madrid
"""Shrink Karl's uploaded art into game-ready sprites.

Crops each image to its visible pixels and fits it in 192x192, keeping
transparency. Reads the originals from the repository's top folder and writes
game/art/<folder>/<name>.png. Run: python3 -I game/tools/import_art.py
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

MAX_SIZE = 192
# Uploaded file name -> (folder, sprite name). "Evil Bakunawa.png" is really Evil Berberoka.
SOURCES = {
    "Evil Tyanak.png": ("enemies", "evil_tyanak"),
    "Evil Tikbalang.png": ("enemies", "evil_tikbalang"),
    "Evil Kapre.png": ("enemies", "evil_kapre"),
    "Evil Manananggal.png": ("enemies", "evil_manananggal"),
    "Evil White Lady.png": ("enemies", "evil_white_lady"),
    "Evil Nuno sa Punso.png": ("enemies", "evil_nuno_sa_punso"),
    "Evil Diwata.png": ("enemies", "evil_diwata"),
    "Evil Bakunawa.png": ("enemies", "evil_berberoka"),
    "Tikbalang.png": ("heroes", "tikbalang"),
    "Kapre.png": ("heroes", "kapre"),
    "Tyanak.png": ("heroes", "tyanak"),
    "Manananggal.png": ("heroes", "manananggal"),
    "White lady.png": ("heroes", "white_lady"),
    "Diwata.png": ("heroes", "diwata"),
    "Nuno sa Punso.png": ("heroes", "nuno_sa_punso"),
    "Berberoka.png": ("heroes", "berberoka"),
}


def main() -> int:
    game_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    repo_dir = os.path.dirname(game_dir)
    for source, (folder, name) in SOURCES.items():
        out_dir = os.path.join(game_dir, "art", folder)
        os.makedirs(out_dir, exist_ok=True)
        image = Image.open(os.path.join(repo_dir, source)).convert("RGBA")
        image = image.crop(image.getchannel("A").getbbox())
        image.thumbnail((MAX_SIZE, MAX_SIZE), Image.LANCZOS)
        path = os.path.join(out_dir, name + ".png")
        image.save(path, optimize=True)
        print(f"{name:22s} {image.size}  {os.path.getsize(path) // 1024} KB")
    corrupted_bakunawa(repo_dir, os.path.join(game_dir, "art", "enemies", "bakunawa.png"))
    return 0


def corrupted_bakunawa(repo_dir: str, out_path: str) -> None:
    """The final boss: Karl's Bakunawa concept, cut out of its sheet and recolored
    into the corrupted palette (near-black violet with crimson highlights)."""
    image = Image.open(os.path.join(repo_dir, "Bakunawa.png")).convert("RGB").crop((0, 0, 705, 1024))
    pixels = np.asarray(image).astype(np.int16)
    height, width, _ = pixels.shape
    # The sheet's background is a flat grey; flood-fill it away from the edges.
    grey = (np.abs(pixels[:, :, 0] - 204) < 16) & (np.abs(pixels[:, :, 1] - 204) < 16) & (np.abs(pixels[:, :, 2] - 205) < 16)
    background = np.zeros((height, width), bool)
    queue = deque()
    for x in range(width):
        for y in (0, height - 1):
            if grey[y, x] and not background[y, x]:
                background[y, x] = True
                queue.append((y, x))
    for y in range(height):
        for x in (0, width - 1):
            if grey[y, x] and not background[y, x]:
                background[y, x] = True
                queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < height and 0 <= nx < width and grey[ny, nx] and not background[ny, nx]:
                background[ny, nx] = True
                queue.append((ny, nx))
    alpha = Image.fromarray(np.where(background, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    cut = image.convert("RGBA")
    cut.putalpha(alpha)
    cut = cut.crop(cut.getchannel("A").getbbox())
    values = np.asarray(cut).astype(np.float32) / 255
    rgb, a = values[:, :, :3], values[:, :, 3:]
    light = (rgb * np.array([0.3, 0.55, 0.15])).sum(axis=2)
    stops = [(0.0, (0.04, 0.02, 0.07)), (0.35, (0.16, 0.08, 0.22)), (0.6, (0.32, 0.12, 0.34)),
             (0.8, (0.75, 0.12, 0.2)), (1.0, (1.0, 0.55, 0.45))]
    graded = np.zeros_like(rgb)
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        band = (light >= p0) & (light <= p1)
        t = ((light - p0) / (p1 - p0))[..., None]
        graded[band] = (np.array(c0) * (1 - t) + np.array(c1) * t)[band]
    graded = np.clip(graded * 0.85 + rgb * 0.15 * np.array([0.8, 0.6, 0.9]), 0, 1)
    result = Image.fromarray((np.concatenate([graded, a], axis=2) * 255).astype(np.uint8), "RGBA")
    result.thumbnail((420, 600), Image.LANCZOS)
    result.save(out_path, optimize=True)
    print(f"bakunawa (boss)        {result.size}  {os.path.getsize(out_path) // 1024} KB")


if __name__ == "__main__":
    sys.exit(main())
