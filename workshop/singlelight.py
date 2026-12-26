"""Track a specular image, not the mass or its discharge, in the Cycles frames.

Image coordinates refer to the uncompressed render. The three matching frames
without the disk test whether this particular mark requires that source.
"""

from pathlib import Path
import sys
import json
import numpy as np
from PIL import Image
from scipy import ndimage

from . import DATA, save
from .rockstudy import numbers
from .swirlcheck import sheet

WINDOW = (545, 270, 880, 560)
CONTROL = (12, 24, 36)
THRESHOLDS = (235, 240, 245)
MIN_AREA = 1500


def mark(rgb, level):
    left, top, right, bottom = WINDOW
    # Label with four-connectivity. A bright line on the glass can enter the
    # corner of the window, so reject small or clipped components.
    white = rgb[top:bottom, left:right].min(2) > level
    labels, n = ndimage.label(white)
    if n == 0:
        return None
    counts = np.bincount(labels.ravel(), minlength=n + 1)
    ids = np.flatnonzero(counts[1:] >= MIN_AREA) + 1
    if len(ids) != 1:
        return None
    y, x = np.nonzero(labels == ids[0])
    if x.min() == 0 or y.min() == 0 or x.max() + 1 == right - left or y.max() + 1 == bottom - top:
        return None
    return dict(area=int(x.size), x=float(left + x.mean()), y=float(top + y.mean()))


def measure(path):
    with Image.open(path) as img:
        assert img.size == (1424, 800)
        pixels = np.asarray(img.convert("RGB"))
    return [mark(pixels, t) for t in THRESHOLDS]


def publish(path):
    case = json.loads((DATA / "single.json").read_text())["cases"][0]
    times = case["data"]
    rows = []
    for j in range(times["frames"]):
        source = measure(path / f"single0-film-{j}.png")
        if not all(source):
            raise ValueError(f"Unresolved mark in source frame {j}")
        if j in CONTROL and any(measure(path / f"single-dark0-{j}.png")):
            raise ValueError(f"False mark in dark control {j}")
        for level, d in zip(THRESHOLDS, source):
            rows.append(
                dict(
                    frame=j,
                    time=times["start"] + j / 48 / case["main"]["speed"],
                    threshold=level,
                    **d,
                    east=times["exposed"][j][0],
                    west=times["exposed"][j][-1],
                    dark=0 if j in CONTROL else None,
                )
            )
    tracks = numbers(rows)
    spans = [np.ptp([r["x"] for r in tracks if r["threshold"] == t]) for t in THRESHOLDS]
    save(
        "singleLight",
        numbers(
            dict(
                window=WINDOW,
                control=CONTROL,
                thresholds=THRESHOLDS,
                spans=spans,
                minArea=MIN_AREA,
                frames=[r for r in tracks if r["threshold"] == 245],
            )
        ),
    )
    sheet(
        "single-light",
        "frame time_s RGB_gt area_px x_px y_px east_mm west_mm control_detected",
        (r.values() for r in tracks),
    )
    print("White reflection span (px)", spans)


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
