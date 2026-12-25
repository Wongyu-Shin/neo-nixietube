"""A continuous bent conductor acts as numeral, shim and terminal.

The upper and lower banks are separate. Coordinates are mm. Pressure
containment is not a role of the microscope slides.
"""

import numpy as np
import subprocess
from pathlib import Path
from .choose import sample, rotate
from .wire import active, geometry
from .form import waist
from .stack import design


def inlet(i, row, x=0.0, sign=1, amount=1.0):
    v = np.array(row["outline"])
    slip = 0.0
    if i == 8:
        shape = waist(v, amount)
        v = shape["polygon"]
        slip = shape["delta"]
    s = -1 if i == 6 else 1
    v = rotate(v, row["tilt"]) * s
    # Leave room to overbend the long third and fifth turns before
    # release. All three return legs stay under the 25 mm glass.
    y = -23 - slip
    a, b = v[1:3]
    stem = a + (b - a) * (y - a[1]) / (b[1] - a[1])
    tab = np.array(
        [
            (x * s, -54 - slip),
            (x * s, -43 - slip),
            (sign * 29, -43 - slip),
            (sign * 29, -33.5 - slip),
            (-sign * 29, -33.5 - slip),
            (-sign * 29, y),
            stem,
        ],
        float,
    )
    return np.vstack((tab, v[2:])) * s


def search(folder):
    folder = Path(folder)
    path = folder / "terminal.in"
    with path.open("w") as f:
        for i, row in enumerate(design()["rows"]):
            p = active(geometry(inlet(i, row))[0])
            print(row["w"], row["h"], len(p), file=f)
            np.savetxt(f, p, fmt="%.9f")
            np.savetxt(f, sample(np.array(row["ink"]), 128), fmt="%.9f")
    binary = folder / "terminal"
    subprocess.run(
        ["c++", "-O3", "-std=c++17", str(Path(__file__).with_name("terminal.cpp")), "-o", str(binary)],
        check=True,
    )
    with path.open() as f:
        data = subprocess.check_output([str(binary.resolve())], stdin=f, text=True)
    return [list(map(int, line.split()[:-1])) + [line.split()[-1]] for line in data.splitlines()]


if __name__ == "__main__":
    import sys

    print(search(sys.argv[1]))
