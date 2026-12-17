#!/usr/bin/env python3
"""Turn one Book2World image batch into browser-ready, separate game assets."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image


ANIMATIONS = {
    "make": ("make-type-sheet.png", 2, 2, 4),
    "fire": ("kiln-sheet.png", 3, 2, 6),
    "compose": ("compose-sheet.png", 2, 2, 4),
    "fix": ("fix-sheet.png", 2, 2, 4),
    "ink": ("ink-sheet.png", 2, 2, 4),
    "print": ("print-sheet.png", 2, 2, 4),
}

MATERIALS = ["clay", "iron", "poop", "rice", "clay-type", "fired-type", "forme", "page"]


def remove_magenta(image: Image.Image) -> Image.Image:
    # Do this over the whole sprite sheet at once. The former per-pixel Python
    # loop made the small post-processing stage slower than it needed to be.
    pixels = np.asarray(image.convert("RGBA"), dtype=np.uint8).copy()
    rgb = pixels[:, :, :3].astype(np.int16)
    distance = np.maximum.reduce((np.abs(rgb[:, :, 0] - 255), rgb[:, :, 1], np.abs(rgb[:, :, 2] - 255)))
    alpha = np.full(distance.shape, 255.0, dtype=np.float32)
    alpha[distance <= 14] = 0
    middle = (distance > 14) & (distance < 160)
    value = (distance[middle] - 14) / (160 - 14)
    alpha[middle] = np.rint(255 * value * value * (3 - 2 * value))
    pixels[:, :, 3] = alpha.astype(np.uint8)
    soften = pixels[:, :, 3] < 255
    pixels[:, :, 1][soften] = np.minimum(
        pixels[:, :, 1][soften],
        np.maximum(pixels[:, :, 0][soften], pixels[:, :, 2][soften]),
    )
    return Image.fromarray(pixels, "RGBA")


def save_grid(image: Image.Image, cols: int, rows: int, names: list[str], output: Path) -> list[str]:
    output.mkdir(parents=True, exist_ok=True)
    width, height = image.size
    cell_width = width // cols
    cell_height = height // rows
    paths = []

    for index, name in enumerate(names):
        col = index % cols
        row = index // cols
        left = col * cell_width
        top = row * cell_height
        right = width if col == cols - 1 else (col + 1) * cell_width
        bottom = height if row == rows - 1 else (row + 1) * cell_height
        frame = image.crop((left, top, right, bottom))
        destination = output / f"{name}.png"
        frame.save(destination, optimize=True)
        paths.append(destination.name)

    return paths


def extract_worker_idle(image: Image.Image, output: Path) -> str:
    rgba = image.convert("RGBA")
    width, height = rgba.size
    # The prompt asks for a 4x3 grid. A generation occasionally returns 3 figures
    # in the first row, so the slightly wider first-cell probe tolerates either.
    probe = rgba.crop((0, 0, width // 3, height // 3))
    alpha = probe.getchannel("A")
    box = alpha.point(lambda value: 255 if value > 18 else 0).getbbox()
    if box:
        pad = 8
        box = (
            max(0, box[0] - pad),
            max(0, box[1] - pad),
            min(probe.width, box[2] + pad),
            min(probe.height, box[3] + pad),
        )
        probe = probe.crop(box)
    destination = output / "worker-idle.png"
    probe.save(destination, optimize=True)
    return destination.name


def prepare_delivery_images(manifest: dict, output: Path) -> dict:
    """Keep original PNGs; publish smaller, same-size WebP playback copies."""
    def convert(name: str, folder: Path = output) -> str:
        source = folder / name
        if source.suffix.lower() == ".webp":
            return name
        target = source.with_suffix(".playback.webp")
        if not target.exists():
            with Image.open(source) as image:
                image.save(target, format="WEBP", quality=86, method=4)
        return target.name if target.stat().st_size < source.stat().st_size else name

    # The dossier also displays source sheets; keep those previews lightweight.
    for name in manifest.get("sheets", []):
        convert(name)

    return {**manifest,
        "world": convert(manifest["world"]),
        "worker": convert(manifest["worker"]),
        "workerSheet": convert(manifest["workerSheet"]),
        "materials": {key: convert(name, output / "materials") for key, name in manifest["materials"].items()},
        "animations": {key: [convert(name, output / "animations" / key) for name in names] for key, names in manifest["animations"].items()},
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--schema", type=Path)
    args = parser.parse_args()

    source = args.input.resolve()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)

    for image_path in source.glob("*.png"):
        shutil.copy2(image_path, output / image_path.name)

    schema = None
    if args.schema and args.schema.exists():
        schema = json.loads(args.schema.read_text(encoding="utf-8"))

    materials = remove_magenta(Image.open(source / "materials-sheet.png"))
    materials.save(output / "materials-sheet.png", optimize=True)
    material_names = [f"item-{index}" for index in range(8)] if schema else MATERIALS
    material_files = save_grid(materials, 4, 2, material_names, output / "materials")

    animations = {}
    if schema:
        for index, step in enumerate(schema["steps"]):
            key = step["key"]
            filename = f"step-{index + 1}-sheet.png"
            sheet = remove_magenta(Image.open(source / filename))
            frame_names = [str(frame_index) for frame_index in range(4)]
            animations[key] = save_grid(sheet, 2, 2, frame_names, output / "animations" / key)
    else:
        for key, (filename, cols, rows, count) in ANIMATIONS.items():
            sheet = Image.open(source / filename).convert("RGBA")
            frame_names = [str(index) for index in range(count)]
            animations[key] = save_grid(sheet, cols, rows, frame_names, output / "animations" / key)

    worker = Image.open(source / "worker-sheet.png")
    worker_file = extract_worker_idle(worker, output)

    manifest = {
        "world": "world-base.png",
        "worker": worker_file,
        "workerSheet": "worker-sheet.png",
        "materials": dict(zip(material_names, material_files, strict=True)),
        "animations": animations,
        "sheets": [path.name for path in sorted(source.glob("*sheet.png"))],
    }
    manifest = prepare_delivery_images(manifest, output)
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False))


if __name__ == "__main__":
    main()
