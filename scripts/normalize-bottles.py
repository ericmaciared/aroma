"""Normalise bottle cut-outs so they sit together in a grid.

Usage: python3 scripts/normalize-bottles.py <in-dir> <out-dir> [--size 720x900] [--matte 255]

Reads every PNG or WebP in <in-dir> and writes <name>.webp to <out-dir>:

0. Cut out: a picture with no transparency at all loses the white that reaches its edges.
1. Defringe: semi-transparent edge pixels still carry the light studio background, which shows
   as a pale halo on colour. Their colour is un-mixed from the matte, and the edge is choked
   by about a pixel so the silhouette is clean.
2. Size by visual weight, not height: bottles are scaled so their silhouettes cover a similar
   share of the frame (a slim bottle no longer looks smaller than a square one), capped so
   tall or wide bottles keep a margin.
3. Shared baseline: every bottle stands on the same line, centred, so a row of cards lines up.

Needs numpy and Pillow.
"""
import argparse
import pathlib

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

AREA = 0.29        # share of the frame the silhouette should cover
MAX_H = 0.76       # caps, as a share of the frame
MAX_W = 0.72
BACKGROUND = 10    # how far from white, of 255, still counts as background
SHADOW = 30        # the same for the lowest tenth, where the bottle's soft shadow lies
BASELINE = 0.855   # where the bottle stands, from the top


def cut_out(im: Image.Image) -> Image.Image:
    """Clears a white background, from the corners inwards, so white inside the bottle stays."""
    im = im.convert("RGBA")
    if im.getchannel("A").getextrema()[0] < 255:
        return im
    # How far each pixel is from white, with a one-pixel border so the fill can go round the bottle.
    dark = ImageChops.invert(im.convert("RGB"))
    r, g, b = dark.split()
    far = Image.new("L", (im.width + 2, im.height + 2), 0)
    far.paste(ImageChops.lighter(ImageChops.lighter(r, g), b), (1, 1))
    solid = far.point(lambda v: 255 if v > BACKGROUND else 0)
    _, top, _, bottom = solid.getbbox() or (0, 0, *far.size)
    foot = (0, bottom - (bottom - top) // 10, far.width, far.height)
    solid.paste(far.crop(foot).point(lambda v: 255 if v > SHADOW else 0), foot)
    ImageDraw.floodfill(solid, (0, 0), 128)
    im.putalpha(solid.crop((1, 1, im.width + 1, im.height + 1)).point(lambda v: 0 if v == 128 else 255))
    return im


def defringe(im: Image.Image, matte: float) -> Image.Image:
    rgba = np.asarray(im.convert("RGBA")).astype(np.float32) / 255
    rgb, a = rgba[..., :3], rgba[..., 3:4]
    m = matte / 255
    edge = (a > 0.02) & (a < 0.98)
    # Observed colour = a * true + (1 - a) * matte, so true = (observed - (1 - a) * matte) / a.
    unmixed = np.clip((rgb - (1 - a) * m) / np.maximum(a, 0.02), 0, 1)
    rgb = np.where(edge, unmixed, rgb)
    # Choke the edge: drop the faintest fringe, then shrink by one pixel.
    alpha = np.clip((a[..., 0] - 0.12) / 0.88, 0, 1)
    alpha_im = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6))
    out = Image.fromarray((rgb * 255).astype(np.uint8), "RGB")
    out.putalpha(alpha_im)
    return out


def normalise(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    w, h = size
    bbox = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bbox:
        raise ValueError("empty image")
    obj = im.crop(bbox)
    coverage = np.asarray(obj.getchannel("A")).astype(np.float32).sum() / 255
    scale = min(
        np.sqrt(AREA * w * h / max(coverage, 1)),
        MAX_H * h / obj.height,
        MAX_W * w / obj.width,
    )
    obj = obj.resize((max(1, round(obj.width * scale)), max(1, round(obj.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", size, (0, 0, 0, 0))
    canvas.alpha_composite(obj, ((w - obj.width) // 2, round(BASELINE * h) - obj.height))
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--size", default="720x900")
    ap.add_argument("--matte", type=float, default=255, help="background the cut-outs were keyed from (255 = white)")
    args = ap.parse_args()
    size = tuple(int(x) for x in args.size.split("x"))
    dst = pathlib.Path(args.dst)
    dst.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in pathlib.Path(args.src).iterdir() if p.suffix.lower() in (".png", ".webp"))
    for p in files:
        out = normalise(defringe(cut_out(Image.open(p)), args.matte), size)
        out.save(dst / f"{p.stem}.webp", "WEBP", quality=88, method=6)
        print(p.name)


if __name__ == "__main__":
    main()
