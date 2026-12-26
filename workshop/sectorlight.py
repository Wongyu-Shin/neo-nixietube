"""Measure a projected light source independently of the simulated trajectory."""

from pathlib import Path
import json
import sys
import numpy as np

from . import DATA, save
from .singlelight import measure, THRESHOLDS, CONTROL, WINDOW, MIN_AREA
from .rockstudy import numbers
from .swirlcheck import sheet


def track(records):
    uv = np.array([(r["x"], r["y"]) for r in records])
    # Image y points down. Count counterclockwise turns about the mean
    # image coordinate only when the path is resolved and closes smoothly.
    p = uv - uv.mean(0)
    z = p[:, 0] - 1j * p[:, 1]
    step = np.angle(np.roll(z, -1) * z.conj(), deg=True)
    sweep = np.ptp(uv, axis=0)
    return dict(
        span=sweep,
        center=uv.mean(0),
        turns=int(np.rint(step.sum() / 360)) if np.min(abs(z)) > 1 and np.max(abs(step)) < 45 else 0,
        maxStep=np.max(abs(step)),
        minRadius=np.min(abs(z)),
        repeat=np.max(np.linalg.norm(uv[:48] - uv[48:], axis=1)),
    )


def publish(path):
    data = json.loads((DATA / "sectors.json").read_text())
    q = data["tracks"][0]
    hz = data["records"][q["key"]]["hz"]
    frames = []
    for j, (x, y) in enumerate(q["xy"]):
        source = measure(path / f"sectors-film-{j}.png")
        if not all(source):
            raise ValueError(f"Missing or clipped reflection at {j}")
        if j in CONTROL and any(measure(path / f"sectors-dark0-{j}.png")):
            raise ValueError(f"Control contained a matching patch at {j}")
        for v, row in zip(THRESHOLDS, source):
            frames.append(
                dict(
                    frame=j,
                    time=q["start"] + j / (48 * hz),
                    threshold=v,
                    **row,
                    east=x,
                    north=y,
                    control=0 if j in CONTROL else None,
                )
            )
    assert len(frames) == 288
    rows = [[f for f in frames if f["threshold"] == v] for v in THRESHOLDS]
    metrics = [track(series) for series in rows]
    save(
        "sectorsLight",
        numbers(
            dict(
                thresholds=THRESHOLDS,
                control=CONTROL,
                window=WINDOW,
                minArea=MIN_AREA,
                metrics=metrics,
                frames=rows[-1],
            )
        ),
    )
    sheet(
        "sectors-light",
        "frame time_s RGB_gt area_px x_px y_px east_mm north_mm control_detected",
        (f.values() for f in frames),
    )
    print("Width, height (pixels) and direction", [(m["span"], m["turns"]) for m in metrics])


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
