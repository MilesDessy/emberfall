"""Paint the game's pictures from art.json with a local image model, then cut, size and encode them.

Run from the repository root with the art virtualenv (tools/art/README.md explains the whole process):

  python tools/art/generate.py heroes/brann foes/wyrm     paint and finish these pictures with their recorded seed
  python tools/art/generate.py --all                      every picture in art.json
  python tools/art/generate.py heroes/brann --seeds 1 2 3 paint candidates into tools/art/out/ and stop, to choose a seed
  python tools/art/generate.py heroes/brann --prompt      print the prompt, to paint with another image generator
  python tools/art/generate.py heroes/brann --finish x.png  finish a picture that was painted elsewhere

A picture's id is its path under art/ without the extension: heroes/brann is art/heroes/brann.webp.
The extension is its kind's format.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = Path(__file__).with_name("art.json")
CANDIDATES_DIR = Path(__file__).with_name("out")
# Transparent margin kept around a cut-out figure, so a glow or a wing tip never touches the edge.
CUT_OUT_MARGIN_RATIO = 0.04
# The game loads WebP; an app icon must be PNG, because that is what phones accept for a home-screen icon.
SAVE_OPTIONS = {
    "webp": lambda kind: {"format": "WEBP", "quality": kind["webpQuality"], "method": 6},
    "png": lambda kind: {"format": "PNG", "optimize": True},
}


def load_manifest():
    return json.loads(MANIFEST_PATH.read_text())


def find_pictures(manifest, ids):
    by_id = {picture["id"]: picture for picture in manifest["pictures"]}
    unknown = [picture_id for picture_id in ids if picture_id not in by_id]
    if unknown:
        sys.exit(f"not in art.json: {', '.join(unknown)}")
    return [by_id[picture_id] for picture_id in ids]


def prompt_for(manifest, picture):
    kind = manifest["kinds"][picture["kind"]]
    return kind["prompt"].format(name=picture["name"], subject=picture["subject"], style=manifest["style"])


def painting_path(picture, seed):
    return CANDIDATES_DIR / f"{picture['id'].replace('/', '-')}_{seed}.png"


def paint(manifest, picture, seed):
    """Run the image model once and return the full-size painting."""
    kind = manifest["kinds"][picture["kind"]]
    model = manifest["model"]
    CANDIDATES_DIR.mkdir(exist_ok=True)
    painted_path = painting_path(picture, seed)
    sketch = ["--image", str(sketch_over(manifest, picture)), str(kind["sketchStrength"])] if "paintedOver" in picture else []
    # The model never overwrites: it would save this painting under another name and leave the old one to be used.
    painted_path.unlink(missing_ok=True)
    subprocess.run(
        [
            str(Path(sys.executable).with_name(model["command"])),
            "--model", model["name"],
            "--quantize", str(model["quantizeBits"]),
            "--steps", str(model["steps"]),
            "--width", str(kind["paintWidthPx"]),
            "--height", str(kind["paintHeightPx"]),
            "--seed", str(seed),
            "--prompt", prompt_for(manifest, picture),
            "--output", str(painted_path),
            *sketch,
        ],
        check=True,
    )
    return painted_path


def lift_off(image, matting_model):
    """The figure without the studio background, where it stood."""
    # Imported here because it loads a neural network that portraits and backgrounds never need.
    from rembg import new_session, remove

    return remove(image, session=new_session(matting_model))


def canvas_around(figure, figure_scale, aspect_ratio):
    """The box, in the painting, that stands the figure on the bottom of a canvas.

    The canvas has the picture's final aspect ratio (width / height), so sizing it afterwards crops nothing.
    figure_scale is the share of the canvas the figure takes along its tighter side: it is what makes a goblin
    smaller than an ogre when the game draws every foe in the same box.
    """
    left, top, right, bottom = figure.getchannel("A").getbbox()
    tight_height_px = max((right - left) / aspect_ratio, bottom - top)
    height_px = round(tight_height_px / figure_scale * (1 + 2 * CUT_OUT_MARGIN_RATIO))
    width_px = round(height_px * aspect_ratio)
    box_left = left - (width_px - (right - left)) // 2
    box_bottom = bottom + round(height_px * CUT_OUT_MARGIN_RATIO)
    return box_left, box_bottom - height_px, box_left + width_px, box_bottom


def grown(box, scale):
    left, top, right, bottom = box
    extra_x, extra_y = round((right - left) * (scale - 1) / 2), round((bottom - top) * (scale - 1) / 2)
    return left - extra_x, top - extra_y, right + extra_x, bottom + extra_y


def painting_under(manifest, picture):
    """The full-size painting of the picture this one is painted over, painted again if it is not at hand."""
    [under] = find_pictures(manifest, [picture["paintedOver"]])
    path = painting_path(under, under["seed"])
    return Image.open(path if path.exists() else paint(manifest, under, under["seed"])).convert("RGBA"), under


def sketch_over(manifest, picture):
    """What the model is given to paint over: the picture under this one, with a rough vine wound around it or a
    rough numeral laid on it."""
    import numpy as np

    from numeral_sketch import sketch_numeral
    from vine_sketch import sketch_vine

    image, _ = painting_under(manifest, picture)
    outline = np.asarray(lift_off(image, manifest["mattingModel"]).getchannel("A")) > 128
    path = painting_path(picture, "sketch")
    if "numeral" in picture:
        sketch = sketch_numeral(image, outline, **picture["numeral"])
    else:
        sketch = sketch_vine(image, outline, picture["loops"], picture["id"])
    sketch.save(path)
    return path


def cut_out(manifest, picture, image):
    kind, matting_model = manifest["kinds"][picture["kind"]], manifest["mattingModel"]
    aspect_ratio = kind["widthPx"] / kind["heightPx"]
    figure = lift_off(image, matting_model)
    if "paintedOver" not in picture:
        return figure.crop(canvas_around(figure, picture["figureScale"], aspect_ratio))
    # Framed as the picture under it, with room around: one can take the other's place and the stone stays put.
    below, under = painting_under(manifest, picture)
    box = canvas_around(lift_off(below, matting_model), under["figureScale"], aspect_ratio)
    return figure.crop(grown(box, kind["roomAround"]))


def finish(manifest, picture, painted_path):
    """Turn a full-size painting into the file the game loads."""
    kind = manifest["kinds"][picture["kind"]]
    image = Image.open(painted_path).convert("RGBA")
    if kind["isCutOut"]:
        image = cut_out(manifest, picture, image)
    image = ImageOps.fit(image, (kind["widthPx"], kind["heightPx"]), Image.Resampling.LANCZOS)
    game_path = REPO_ROOT / "art" / f"{picture['id']}.{kind['format']}"
    game_path.parent.mkdir(parents=True, exist_ok=True)
    image.save(game_path, **SAVE_OPTIONS[kind["format"]](kind))
    print(f"{picture['id']}: {game_path.relative_to(REPO_ROOT)} ({game_path.stat().st_size // 1024} KB)")


def parse_arguments():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("ids", nargs="*", help="picture ids from art.json, such as heroes/brann")
    parser.add_argument("--all", action="store_true", help="every picture in art.json")
    parser.add_argument("--seeds", nargs="+", type=int, help="paint these candidate seeds and stop")
    parser.add_argument("--prompt", action="store_true", help="print the prompts and stop")
    parser.add_argument("--finish", type=Path, metavar="PNG", help="finish this painting as the one id given")
    return parser.parse_args()


def print_prompts(manifest, pictures):
    for picture in pictures:
        print(f"{picture['id']}: {prompt_for(manifest, picture)}\n")


def finish_painted_elsewhere(manifest, pictures, painted_path):
    if len(pictures) != 1:
        sys.exit("--finish takes exactly one picture id")
    finish(manifest, pictures[0], painted_path)


def paint_candidates(manifest, pictures, seeds):
    for picture in pictures:
        for seed in seeds:
            print(paint(manifest, picture, seed))


def paint_and_finish(manifest, pictures):
    for picture in pictures:
        finish(manifest, picture, paint(manifest, picture, picture["seed"]))


def main():
    arguments = parse_arguments()
    manifest = load_manifest()
    ids = [picture["id"] for picture in manifest["pictures"]] if arguments.all else arguments.ids
    pictures = find_pictures(manifest, ids)
    if arguments.prompt:
        print_prompts(manifest, pictures)
    elif arguments.finish:
        finish_painted_elsewhere(manifest, pictures, arguments.finish)
    elif arguments.seeds:
        paint_candidates(manifest, pictures, arguments.seeds)
    else:
        paint_and_finish(manifest, pictures)


if __name__ == "__main__":
    main()
