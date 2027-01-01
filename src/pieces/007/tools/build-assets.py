"""Builds the runtime art for 007 from the handoff assets and the painted planes.

Usage: python3 build-assets.py <handoff-dir> <planes-dir>
Needs Pillow. The planes are painted on flat magenta, which this keys out.
"""

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

handoff, planes = Path(sys.argv[1]), Path(sys.argv[2])
out = Path(__file__).resolve().parent.parent / "assets"
out.mkdir(exist_ok=True)
PLANE_WIDTH = 1920


def save(image, name, quality=84):
    path = out / f"{name}.webp"
    image.save(path, "WEBP", quality=quality, method=6)
    print(f"{path.name}: {image.size} {path.stat().st_size / 1024:.0f} KiB")


def load_plane(name):
    image = Image.open(planes / f"legend-{name}.jpg").convert("RGB")
    height = round(image.height * PLANE_WIDTH / image.width)
    return image.resize((PLANE_WIDTH, height), Image.LANCZOS)


def key(image, solid_below=1.0, foliage=False, flowers=None):
    """Alpha from how magenta a pixel is, then clamps the pink spill left in the art.

    Foliage is never pink, so it is clamped everywhere; ridges keep their blue haze and
    are clamped only along the cut. `flowers` is a box (fractions) that is really purple.
    """
    red, green, blue = image.split()
    excess = ImageChops.subtract(ImageChops.darker(red, blue), green)
    low, high = 10, 84
    alpha = excess.point([255 - max(0, min(255, (v - low) * 255 // (high - low))) for v in range(256)])
    top = round(image.height * solid_below)
    if top < image.height:
        ImageDraw.Draw(alpha).rectangle((0, top, image.width, image.height), fill=255)
    if foliage:
        spill = Image.new("L", image.size, 255)
    else:
        spill = alpha.point([255 if v < 250 else 0 for v in range(256)])
        spill = spill.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))
    if flowers:
        box = [round(f * s) for f, s in zip(flowers, image.size * 2)]
        ImageDraw.Draw(spill).rectangle(box, fill=0)
        ImageDraw.Draw(alpha).rectangle(box, fill=255)
    clean = Image.merge(
        "RGB",
        (
            ImageChops.darker(red, green.point(lambda v: min(255, v + 16))),
            green,
            ImageChops.darker(blue, green.point(lambda v: v if foliage else min(255, v + 10))),
        ),
    )
    result = Image.composite(clean, image, spill)
    result.putalpha(alpha)
    return result


def fade_in(image, start, end):
    """Hides everything above `start` and eases to solid at `end` (fractions of height)."""
    ramp = Image.new("L", (1, image.height))
    for y in range(image.height):
        t = (y / image.height - start) / (end - start)
        ramp.putpixel((0, y), round(255 * max(0.0, min(1.0, t))))
    result = image.copy()
    result.putalpha(ImageChops.multiply(image.getchannel("A"), ramp.resize(image.size)))
    return result


save(load_plane("sky"), "sky", 80)
mountains = key(load_plane("mountains"))
save(mountains, "mountains")
save(fade_in(mountains, 0.61, 0.67), "ridges")
save(key(load_plane("valley"), 0.92, foliage=True), "valley")
save(key(load_plane("foreground"), 0.95, foliage=True, flowers=(0, 0.86, 0.11, 1)), "foreground")

title = Image.open(handoff / "assets/title-lettering.png")
print("lettering bounds", title.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox())
save(title.crop((196, 150, 1528, 722)), "title", 90)

def match_tile_to_lettering(tile):
    """Keep the triangle and bevel, and grade the face to the lettering champagne."""
    tile = tile.convert("RGBA")
    alpha = tile.getchannel("A")
    width, height = tile.size
    pixels = alpha.load()
    seen = set()
    best = []
    for y in range(height):
        for x in range(width):
            if (x, y) in seen or pixels[x, y] < 24:
                continue
            stack = [(x, y)]
            seen.add((x, y))
            component = []
            while stack:
                cx, cy = stack.pop()
                component.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < width and 0 <= ny < height and (nx, ny) not in seen and pixels[nx, ny] >= 24:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(component) > len(best):
                best = component
    keep = set(best)
    lum = tile.convert("L")
    soft = lum.filter(ImageFilter.GaussianBlur(4.0))
    wide = lum.filter(ImageFilter.GaussianBlur(12))
    soft_px, wide_px = soft.load(), wide.load()
    values = sorted(soft_px[x, y] for x, y in best)
    low, high = values[int(len(values) * 0.05)], values[int(len(values) * 0.95)]
    shadow, mid, light, hilite = (214, 170, 92), (242, 206, 122), (250, 226, 154), (255, 238, 188)

    def mix(a, b, t):
        return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

    def grade(t):
        t = 0 if t < 0 else 1 if t > 1 else t
        if t < 0.38:
            return mix(shadow, mid, t / 0.38)
        if t < 0.76:
            return mix(mid, light, (t - 0.38) / 0.38)
        return mix(light, hilite, (t - 0.76) / 0.24)

    out = Image.new("RGBA", tile.size, (0, 0, 0, 0))
    out_px = out.load()
    for y in range(height):
        lift = 0.045 * (1 - y / height)
        for x in range(width):
            if (x, y) not in keep:
                continue
            t = (soft_px[x, y] - low) / max(1, high - low) + lift
            bevel = (soft_px[x, y] - wide_px[x, y]) / 64
            out_px[x, y] = (*grade(t + bevel * 0.2), pixels[x, y])
    return out


tile = match_tile_to_lettering(Image.open(handoff / "assets/emblem/gold-tile.png"))
save(tile.resize((440, round(tile.height * 440 / tile.width)), Image.LANCZOS), "tile", 92)

for source, name, width in (
    ("sword-prop.png", "sword", 900),
    ("treasure-chest-prototype.png", "chest", 640),
):
    image = Image.open(handoff / "assets" / source)
    save(image.resize((width, round(image.height * width / image.width)), Image.LANCZOS), name, 88)
