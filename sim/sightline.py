"""Maximize the worst exposed area of a glyph. Orthographic, before refraction.
Run cad/electrodes.py first. Projects the solid shapes imported from STEP.
"""

from pathlib import Path
from functools import lru_cache
from math import tan, radians
import json
import cadquery as cq
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
folder = ROOT / "web/app/lab"
cache = {}


def geometry(revision):
    solids = (
        cq.importers.importStep(
            str(ROOT / f"web/public/lab/electrodes-{revision}.step")
        )
        .solids()
        .vals()
    )
    data = []
    for solid in solids:
        vertices, faces = solid.tessellate(0.015, 0.09)
        # Fit checks use the upper part of each insert; ignore leads and tabs.
        top = [v.y for v in vertices if v.z > 26]
        y = round((max(top) + min(top)) / 1.5) * 0.75
        data.append((y, vertices, faces))
    return sorted(data, key=lambda entry: entry[0])


def solve(revision, scale):
    shapes = (
        cache.setdefault(revision, geometry(revision))
        if revision not in cache
        else cache[revision]
    )
    layers = (
        [None] + list(range(10))
        if revision == "r1"
        else [0, 1, None, *range(2, 9), None, 9]
    )
    order = list(range(10))
    depth = [y for y, _, _ in shapes]

    def mask(index, angle, slot):
        y0, v, tri = shapes[index]
        image = Image.new("1", (18 * scale, 12 * scale))
        draw = ImageDraw.Draw(image)
        shear = tan(radians(angle))
        xy = [
            (
                round((p.x + 9 + (p.y - y0 + depth[slot]) * shear) * scale),
                round((36 - p.z) * scale),
            )
            for p in v
        ]
        for a, b, c in tri:
            if min(xy[a][1], xy[b][1], xy[c][1]) < 12 * scale:
                draw.polygon([xy[a], xy[b], xy[c]], fill=1)
        return int.from_bytes(image.tobytes(), "little")

    masks = [mask(layers.index(i), 0, layers.index(i)) for i in order]
    screens = [(j, mask(j, 0, j)) for j, x in enumerate(layers) if x is None]
    slots = [j for j, x in enumerate(layers) if x is not None]

    @lru_cache(maxsize=None)
    def blocked(bits):
        if not bits:
            return 0
        i = bits.bit_length() - 1
        return blocked(bits ^ (1 << i)) | masks[i]

    # Front-on, only the set of earlier glyphs matters, not their order.
    # Keep the best lower bound for each subset and its attaining order.
    dp = {0: (1.0, [])}
    for bits in range(1023):
        occlusion = blocked(bits)
        for j, screen in screens:
            if j < slots[bits.bit_count()]:
                occlusion |= screen
        for i in order:
            nxt = bits | (1 << i)
            if nxt == bits:
                continue
            visibility = (masks[i] & ~occlusion).bit_count() / masks[i].bit_count()
            score = min(dp[bits][0], visibility)
            if nxt not in dp or score > dp[nxt][0]:
                dp[nxt] = (score, dp[bits][1] + [i])

    def evaluate(sequence, angle):
        seen = 0
        fractions = [0] * 10
        for j, layer in enumerate(layers):
            if layer is None:
                seen |= mask(j, angle, j)
            else:
                i = sequence[layer]
                full = mask(layers.index(i), angle, j)
                fractions[i] = round((full & ~seen).bit_count() / full.bit_count(), 5)
                seen |= full
        return fractions

    angles = (-15, 0, 15)
    seq = dp[1023][1]
    return dict(
        sequence=seq,
        original=[evaluate(order, a) for a in angles],
        reordered=[evaluate(seq, a) for a in angles],
    )


if __name__ == "__main__":
    results = {}
    for rev in ("r1", "r2"):
        result = solve(rev, 40)
        results[rev] = result
        for k in ("original", "reordered"):
            print(rev, k, result["sequence"], [min(x) for x in result[k]], flush=True)
    (folder / "optical.json").write_text(json.dumps(results, indent=2) + "\n")
