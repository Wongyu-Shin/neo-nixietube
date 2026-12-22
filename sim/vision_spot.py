"""How much light can a smaller test area collect?
Tile the full image for a fine survey, then resample the brightest region.
The image-side sampling can be finer than the 0.2 mm emission voxels.
No ocular blur, detection probability or human threshold is inferred.
"""

import argparse
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter

from .flash_report import AREA, offsets
from .feedback_report import csvfile
from .pulse_report import write
from .pulse_light import Camera, detector


def view(cam, pitch, centre, span, radius):
    w, h = span
    out = np.zeros((round(h / pitch), round(w / pitch)))
    for w0, pos in offsets(radius):
        image = cam.render(pixel=pitch, glass=True, shift=centre, span=span, offset=pos)
        out += (image[:, :, 2] + image[:, :, 8]) * (AREA * w0)
        del image
    return out


def tiled(cam, pitch):
    return np.vstack(
        [
            np.hstack(
                [
                    view(cam, pitch, (x, y), (11.0, 10.0), 0.0)
                    for x in (-16.5, -5.5, 5.5, 16.5)
                ]
            )
            for y in (15.0, 5.0, -5.0, -15.0)
        ]
    )


def measure(img, pitch, centre):
    score, (j, i) = detector(img, pitch, 300.0, arcminutes=1.0)
    u = centre[0] + (i + 0.5 - img.shape[1] * 0.5) * pitch
    v = centre[1] - (j + 0.5 - img.shape[0] * 0.5) * pitch
    sigma = 600 * np.tan(np.deg2rad(1.0 / 120.0)) / (pitch * np.sqrt(8 * np.log(2.0)))
    blur = gaussian_filter(img, sigma=sigma, mode="constant", truncate=5)
    weighted = np.max(blur) * 2 * np.pi * sigma**2
    return dict(disc=score, gaussian=weighted, u=u, v=v)


def report(folder):
    rows = []
    for key in ["pulse-one0", "pair-pair-0", "pair-thin14-0"]:
        with np.load(folder / f"{key}.npz") as f:
            cam = Camera(folder, f)
        img = tiled(cam, 0.02)
        survey = measure(img, 0.02, (0.0, 0.0))
        rows.append(dict(name=key, pitch=0.02, aperture=0.0, width=44.0, **survey))
        centre = np.round([survey["u"], survey["v"]], 1)
        for pitch, rad in ((0.04, 0), (0.02, 0), (0.01, 0), (0.01, 3.5)):
            img = view(cam, pitch, centre, (4.0, 4.0), rad)
            q = measure(img, pitch, centre)
            if pitch == 0.02:
                assert abs(q["disc"] - survey["disc"]) < 1.0e-6
            rows.append(dict(name=key, pitch=pitch, aperture=rad, width=4.0, **q))
        print(key, survey, rows[-1], flush=True)
    csvfile("flash-spot", rows)
    write("flash-spot", rows)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    report(p.parse_args().folder)
