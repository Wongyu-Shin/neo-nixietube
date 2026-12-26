"""Wire accounting and independent linked-flux check for the two dry forms."""

import numpy as np

from . import save
from .rockstudy import numbers
from .swirlcheck import sheet
from .pancake import spread, mutual, position, END, SKIN, PITCH, FORM
from .probereport import four
from .probeform import HEIGHT

CASES = [
    (10.0, 10.0, 0.0),
    (10.0, -10.0, 0.0),
    (0.0, 10.0, 0.0),
    (0.0, -10.0, 0.0),
    (-10.0, 10.0, 0.0),
    (-10.0, -10.0, 0.0),
    (10.0, 10.0, 30.0),
    (10.0, -10.0, 30.0),
]
RES = 92
CUTS = [(12, 2100.0), (4, 660.0)]


def report():
    rows = []
    checks = []
    for n, cut in CUTS:
        a = spread(n, 1024)
        prev = spread(n, 512)
        assert abs(prev["separation"] - a["separation"]) < 0.0002
        assert a["inner"] > FORM and SKIN < spread(n, RES)["separation"]
        tail = (cut - a["length"]) / 2
        assert tail > 80
        checks.append(dict(n=n, cut=cut, tail=tail, **a))
        path = next(position(n, upper=n == 4, res=RES))
        for j, (x, y, z) in enumerate(path):
            rows.append([n * 6, j, x, y, z])
    sheet("double-spiral", "coil index x_mm y_mm z_mm", numbers(rows))
    trials = []
    for x, y, d in CASES:
        ref = four(x, 9.6 + d)[int(y < 0)]["mutual"]
        values = [mutual(x, y, HEIGHT + d, k) for k in (48, 96, 192)]
        long = mutual(x, y, HEIGHT + d, 96, end=END + 30.0)
        trials.append(
            dict(
                x=x,
                y=y,
                extra=d,
                rings=ref,
                wire=values[-1],
                variation=long - values[1],
                convergence=abs(values[-1] - values[1]),
                runs=values,
            )
        )
        print(numbers(trials[-1]), flush=True)
    # Copper only. The mass excludes insulation, spool and allowance beyond the cut lengths.
    length = 3 * sum(cut for _, cut in CUTS)
    area = np.pi / 4
    save(
        "spirals",
        numbers(
            dict(
                wire=checks,
                trials=trials,
                steps=RES,
                cut=length * 0.001,
                skin=SKIN,
                pitch=PITCH,
                grams=length * area * 8.96e-3,
            )
        ),
    )


if __name__ == "__main__":
    report()
