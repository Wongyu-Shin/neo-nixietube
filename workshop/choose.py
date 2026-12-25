"""Joint search for windable numeral dimensions and front-to-back order.

Run from the project root. This module compiles sight.cpp. Use a temporary
directory for the indexed binary visibility cache. Files for the site
are emitted separately by workshop.design.
"""

from pathlib import Path
import subprocess
import sys
import numpy as np
from .wire import controls, geometry, active
from .form import wind, waist


def rotate(v, deg):
    a = np.radians(deg)
    return v @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])


def candidates(tilt=False):
    styles = [[] for _ in range(10)]
    # Number 8 uses one fixed waist press, 6 and 9 one shared pattern.
    for i in range(10):
        for h in [15.0, 13.6, 16.4] if tilt else [15.0, 13.4, 14.2, 15.8, 16.6]:
            for w in [8.8, 7.5, 10.1] if tilt else [8.8, 7.2, 8.0, 9.6, 10.4]:
                if i == 8 and (w != 8.8 or h != 15.0):
                    continue
                if i == 1 and w != 8.8:
                    continue
                if i == 4 and w < 8.0:
                    continue
                if not 0.455 <= w / h <= 0.71:
                    continue
                v = controls(w, h)[i]
                try:
                    p, b, L, _ = geometry(v)
                    trial = wind(waist(v, 0)["polygon"] if i == 8 else v)
                except (ValueError, AssertionError):
                    continue
                if min(x["clearance"] for x in trial) < 0.05:
                    continue
                for degree in [0.0, -4.0, 4.0] if tilt and i != 8 else [0.0]:
                    angle = -degree if i == 9 else degree
                    styles[i].append(
                        (w, h, v, rotate(active(p, h), angle), active(rotate(p, angle)), angle)
                    )
    return styles


def sample(p, n):
    s = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = (np.arange(n) + 0.5) * s[-1] / n
    return np.stack([np.interp(t, s, x) for x in p.T], axis=1)


def write(path, tilt=False):
    with Path(path).open("w") as f:
        for i, opts in enumerate(candidates(tilt)):
            print(i, len(opts))
            print(len(opts), file=f)
            for w, h, v, p, line, degree in opts:
                print(w, h, len(line), file=f)
                np.savetxt(f, line, fmt="%.9f")
                np.savetxt(f, sample(p, 128), fmt="%.9f")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    write(folder / "sight.in", "--tilt" in sys.argv)
    binary = folder / "sight"
    subprocess.run(
        [
            "c++",
            "-O3",
            "-std=c++17",
            *(["-DDENSE"] if "--tilt" in sys.argv else []),
            str(Path(__file__).with_name("sight.cpp")),
            "-o",
            str(binary),
        ],
        check=True,
    )
    with (folder / "sight.in").open() as f:
        subprocess.run([str(binary.resolve())], cwd=folder, stdin=f, check=True)
