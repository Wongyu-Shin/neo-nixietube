"""Direct-ray optics of R4. Orthographic, unpolarized, cylindrical wall.
At each height the ray path stays in the horizontal cross-section.
Only the intended numeral strokes count as signal. Tabs count as blockers.
"""

from pathlib import Path
import json, sys
from math import radians, cos, sin
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "cad"))


def bend(d, normal, n1, n2):
    ci = (normal * d).sum(axis=1, keepdims=True)
    eta = n1 / n2
    ct = np.sqrt(1 - eta**2 * (1 - ci**2))
    rs = ((n1 * ci - n2 * ct) / (n1 * ci + n2 * ct)) ** 2
    rp = ((n2 * ci - n1 * ct) / (n2 * ci + n1 * ct)) ** 2
    return eta * d + (ct - eta * ci) * normal, (1 - (rs + rp) / 2).ravel()


def rays(offset, angle, index):
    a = radians(angle)
    d = np.array([-sin(a), cos(a)])
    outer = (
        offset[:, None] * np.array([cos(a), sin(a)])
        - np.sqrt(12.5**2 - offset[:, None] ** 2) * d
    )
    refracted, tw = bend(d, -outer / 12.5, 1, index)
    b = (outer * refracted).sum(axis=1, keepdims=True)
    inner = outer + refracted * (-b - np.sqrt(b**2 - (12.5**2 - 11**2)))
    transmitted, tg = bend(refracted, -inner / 11, index, 1)
    return outer, inner, transmitted, tw * tg


def measure(scale, angles, index, shifts=((0.0, 0.0), (0.0, 0.0)), export_masks=False):
    from insert_r4 import plates, order

    # Reuse the cross-sections used to extrude the R4 STEP solids.
    # Render the 14 mm high readout window with z pointing up.
    def raster(poly):
        im = Image.new("1", (20 * scale, 14 * scale))
        draw = ImageDraw.Draw(im)

        def fill(ring, ink):
            draw.polygon(
                [
                    (round((10 + x) * scale), round((7 - z) * scale))
                    for x, z in ring.coords
                ],
                fill=ink,
            )

        fill(poly.exterior, 1)
        for cut in poly.interiors:
            fill(cut, 0)
        return np.asarray(im)

    layers = [(y, raster(face), raster(plate)) for y, face, plate in plates(shifts)]
    rows = []
    for angle in angles:
        u = np.arange(-9 * scale, 9 * scale) / scale
        _, p, d, t = rays(u, angle, index)
        cover = np.zeros((14 * scale, len(u)), dtype=bool)
        fractions = [0] * 10
        screens = []
        free = [None] * 10

        def bits(image):
            return int.from_bytes(np.packbits(image).tobytes(), "little")

        for (y, glyph, plate), key in zip(layers, order):
            step = (y - p[:, 1]) / d[:, 1]
            x = p[:, 0] + d[:, 0] * step

            def sample(image, dx):
                col = np.rint((10 + x + dx * d[:, 0] / d[:, 1]) * scale).astype(int)
                valid = (col >= 0) & (col < image.shape[1]) & (step > 0)
                return image[:, col.clip(0, image.shape[1] - 1)] & valid

            if isinstance(key, int):
                target = sample(glyph, 0)
                if export_masks:
                    free[key] = (bits(target & ~cover), int(target.sum()))
                fractions[key] = round(
                    float(
                        ((target & ~cover).sum(axis=0) @ t) / (target.sum(axis=0) @ t)
                    ),
                    5,
                )
            # Five evenly spaced planes through the 0.2 mm plate thickness.
            blocker = np.zeros_like(cover)
            for dx in (-0.1, -0.05, 0, 0.05, 0.1):
                blocker |= sample(plate, dx)
            if export_masks and isinstance(key, str):
                screens.append(bits(blocker))
            else:
                cover |= blocker
        rows.append((free, screens) if export_masks else fractions)
    return rows


if __name__ == "__main__":
    angles = [-22.5, -15, -7.5, 0, 7.5, 15, 22.5]
    report = dict(
        angles=angles,
        air=measure(100, angles, 1.0),
        glass=measure(100, angles, 1.4714),
        coarse=measure(60, angles, 1.4714),
    )
    for key in ("air", "glass", "coarse"):
        print(key, [min(row) for row in report[key]])
    print("Max change", np.abs(np.subtract(report["coarse"], report["glass"])).max())
    (ROOT / "web/app/lab/refraction.json").write_text(
        json.dumps(report, indent=2) + "\n"
    )
