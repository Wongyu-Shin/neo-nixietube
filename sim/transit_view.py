"""Export the calculated surface in mm for macro photography and the viewer."""

from pathlib import Path
import json
import argparse
import numpy as np
from scipy.interpolate import PchipInterpolator
from .transit_run import BIN, WEB, describe, serial
from .transit_forms import Drop


def band(a):
    s = describe(a)
    end = s["close"]
    times = np.asarray(a["times"])
    # The initial shape relaxes quickly; preserve a faster clock there.
    grid = np.unique(np.r_[np.arange(0, 0.09, 0.002), np.arange(0, end, 0.01), end])
    coefs = PchipInterpolator(times, np.array(a["outline"]), axis=0)(grid)
    theta = np.linspace(np.pi, 0.0, 241)
    profiles = []
    points = []
    for t, x in zip(grid, coefs):
        d = Drop.constrained(x[0], x[3:])
        p = 2 * d.outline(theta)
        p[0, 0] = 0
        lo, hi = d.interval()
        g = d.loads(a["bo"])
        points.append(
            [
                t * 1.0e3,
                g["centre"] * 2,
                lo * 2,
                9.0 - hi * 2,
                (lo + hi),
                g["area"] * 0.5,
            ]
        )
        profiles.append(p)
    speed = np.gradient(np.array(points)[:, 1], grid)
    info = dict(
        step=25,
        end=end * 1000,
        width=len(theta),
        frames=1 + int(end * 25),
        series=np.round(np.c_[points, speed], 7).tolist(),
    )
    return info, np.array(profiles, dtype="<f4")


def export(folder, study="ref", out=BIN, metadata=WEB):
    info = {}
    frames = []
    for tag in ("held", "free"):
        data = json.loads((folder / (study + "-" + tag + ".json")).read_text())
        keys, block = band(data)
        info[tag] = keys
        frames.append(block)
        print(tag, keys["frames"], block.shape, keys["end"], flush=True)
    np.concatenate(frames, axis=0).tofile(out / "transit.bin")
    (metadata / "transit-poses.json").write_text(
        json.dumps(info, default=serial, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    export(p.parse_args().folder)
