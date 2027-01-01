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


def paint(manifest, picture, seed):
    """Run the image model once and return the full-size painting."""
    kind = manifest["kinds"][picture["kind"]]
    model = manifest["model"]
    CANDIDATES_DIR.mkdir(exist_ok=True)
    painted_path = CANDIDATES_DIR / f"{picture['id'].replace('/', '-')}_{seed}.png"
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
        ],
        check=True,
    )
    return painted_path


def cut_out(image, matting_model, figure_scale, aspect_ratio):
    """Remove the studio background and stand the figure on the bottom of a transparent canvas.

    The canvas has the picture's final aspect ratio (width / height), so sizing it afterwards crops nothing.
    figure_scale is the share of the canvas the figure takes along its tighter side: it is what makes a goblin
    smaller than an ogre when the game draws every foe in the same box.
    """
    # Imported here because it loads a neural network that portraits and backgrounds never need.
    from rembg import new_session, remove

    figure = remove(image, session=new_session(matting_model))
    figure = figure.crop(figure.getchannel("A").getbbox())
    tight_height_px = max(figure.width / aspect_ratio, figure.height)
    height_px = round(tight_height_px / figure_scale * (1 + 2 * CUT_OUT_MARGIN_RATIO))
    width_px = round(height_px * aspect_ratio)
    margin_px = round(height_px * CUT_OUT_MARGIN_RATIO)
    canvas = Image.new("RGBA", (width_px, height_px), (0, 0, 0, 0))
    canvas.paste(figure, ((width_px - figure.width) // 2, height_px - margin_px - figure.height))
    return canvas


def finish(manifest, picture, painted_path):
    """Turn a full-size painting into the file the game loads."""
    kind = manifest["kinds"][picture["kind"]]
    image = Image.open(painted_path).convert("RGBA")
    if kind["isCutOut"]:
        image = cut_out(image, manifest["mattingModel"], picture["figureScale"], kind["widthPx"] / kind["heightPx"])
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
