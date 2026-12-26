"""Derives the 006 web assets from the approved reference PNG.

    python3 -m venv /tmp/gilded-venv
    /tmp/gilded-venv/bin/pip install numpy scipy scikit-image pillow
    /tmp/gilded-venv/bin/python src/experiments/006/tools/build-maps.py

Writes, beside the untouched reference:
  gilded-master.webp  the artwork with a transparent background
  gilded-flow.png     R: when the flow arrives, travelling through the metal itself
                      G: distance from the stroke's centreline (0) to its edge (1)
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.graph import MCP_Geometric
from skimage.morphology import medial_axis

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SOURCE = ASSETS / "haungo-gilded-reference.png"

GOLD_LUMA = 9
# Dark gaps between leaves are recessed metal. The smallest true counter is about 2000 px.
MAX_RECESS_AREA = 1500
MAP_SCALE = 2
# The flow enters at the left foot of the H (artwork pixels).
FLOW_START = (60, 530)
# The dot is the only separate piece, so it has its own slot after the flow ends.
FLOW_END = 0.93
DOT_START = 0.955


def smooth_inside(values, mask, sigma):
    """Gaussian blur that never mixes in values from outside the mask."""
    weight = ndi.gaussian_filter(mask.astype(float), sigma)
    return ndi.gaussian_filter(np.where(mask, values, 0), sigma) / np.maximum(weight, 1e-6)


def solid_silhouette(luma):
    gold = ndi.binary_opening(luma > GOLD_LUMA)
    labels, count = ndi.label(gold, np.ones((3, 3)))
    sizes = ndi.sum(gold, labels, range(1, count + 1))
    word, dot = np.argsort(-sizes)[:2] + 1
    solid = np.isin(labels, (word, dot))
    holes, count = ndi.label(~solid)
    sizes = ndi.sum(~solid, holes, range(1, count + 1))
    recesses = np.flatnonzero(sizes < MAX_RECESS_AREA) + 1
    return solid | np.isin(holes, recesses)


def flow_map(solid):
    labels, count = ndi.label(solid, np.ones((3, 3)))
    assert count == 2, f"expected the fused word and the dot, found {count} pieces"
    sizes = ndi.sum(solid, labels, (1, 2))
    word = labels == np.argmax(sizes) + 1
    dot = solid & ~word

    # Rough leaf edges would sprout stray branches, so the centrelines come from a softened outline.
    outline = ndi.gaussian_filter(solid.astype(float), 4) > 0.5
    skeleton, depth = medial_axis(outline, return_distance=True)
    nearest = ndi.distance_transform_edt(~skeleton, return_distances=False, return_indices=True)
    half_width = np.maximum(depth[tuple(nearest)], 1)
    edge = smooth_inside(np.clip(1 - depth / half_width, 0, 1), solid, 2.5)

    # Faster along the centre of a stroke, so the front follows the letter instead of cutting it.
    speed = 0.35 + 0.65 * np.clip(depth / 22, 0, 1)
    cost = np.where(word, 1 / speed, -1)
    row, column = FLOW_START[1] // MAP_SCALE, FLOW_START[0] // MAP_SCALE
    assert word[row, column], "FLOW_START must sit on the metal"
    arrival, _ = MCP_Geometric(cost).find_costs([(row, column)])
    assert np.isfinite(arrival[word]).all()
    arrival = np.where(word, arrival, 0)
    flow = smooth_inside(arrival / arrival[word].max(), word, 3) * FLOW_END

    rows, columns = np.nonzero(dot)
    grid = np.indices(solid.shape)
    radius = np.hypot(grid[0] - rows.mean(), grid[1] - columns.mean())
    flow[dot] = DOT_START + (1 - DOT_START) * radius[dot] / radius[dot].max()

    # Carry edge values outward so texture filtering never samples empty background.
    nearest = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    return flow[tuple(nearest)], edge[tuple(nearest)]


def main():
    rgb = np.asarray(Image.open(SOURCE).convert("RGB"))
    height, width = rgb.shape[:2]
    solid = solid_silhouette(rgb @ np.array([0.2126, 0.7152, 0.0722]))

    alpha = np.clip(ndi.gaussian_filter(ndi.binary_dilation(solid).astype(float), 0.8), 0, 1)
    alpha[solid] = 1
    master = np.dstack([rgb, np.round(alpha * 255).astype(np.uint8)])
    Image.fromarray(master).save(ASSETS / "gilded-master.webp", lossless=True, quality=100, method=6)

    small = Image.fromarray(solid).convert("L").resize(
        (width // MAP_SCALE, height // MAP_SCALE), Image.BOX
    )
    flow, edge = flow_map(np.asarray(small) > 127)
    maps = np.dstack([flow, edge, np.zeros_like(flow)])
    Image.fromarray(np.round(np.clip(maps, 0, 1) * 255).astype(np.uint8)).save(
        ASSETS / "gilded-flow.png", optimize=True
    )


if __name__ == "__main__":
    main()
