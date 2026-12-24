"""Check resolution near the screen threshold and follow the stable branch
from an uncharged sphere when Newton iteration from the sphere failed.
The resulting envelope is only a sampled path in the symmetric subspace.
"""

import json
import numpy as np
from .shell_files import APP, table, save, K
from .shell_search import Cell, Pair, Vessel, Basis, Resolution, design, FINE, entry
from dataclasses import replace
from .shell_trials import EYES, WIDE, Plane
from .shell_relay import fixed

FINER = Resolution(72, 14, 308, 17, Basis(144, 834, 16, 11, 7, 9216))


def recover(i, v, pair, mesh=FINE):
    f = Cell(v, pair, 1.25, -1.0, mesh)
    limit = v.gap * 1e3 - 20.0
    z = None
    hi = 0.0
    status = "limit"
    seen = 0
    height = 0.0
    for h in np.linspace(0, limit, round(limit) + 1)[1:]:
        try:
            z = f.step(h, z, xtol=2e-11)
        except (ArithmeticError, np.linalg.LinAlgError):
            status = "iteration"
            break
        if z[-1] < 0 or not np.isfinite(z[-1]):
            status = "branch"
            break
        q = np.sqrt(z[-1]) * 100.0
        seen += 1
        height = float(h)
        hi = max(float(q), hi)
        if q >= 100.0:
            try:
                solved = fixed(f, 100, z)
                return dict(
                    i=i,
                    sampled=seen,
                    hMax=height,
                    qMax=hi,
                    status="root",
                    **entry(f, solved),
                )
            except ArithmeticError:
                status = "retry"
                break
    return dict(i=i, sampled=seen, hMax=height, qMax=hi, status=status)


def main():
    rows = json.loads((APP / "screen.json").read_text())["values"]
    fine = json.loads((APP / "full.json").read_text())["rows"]
    near = []
    retry = []
    for i, (raw, point) in enumerate(zip(rows, fine, strict=True)):
        v = Vessel(wall=raw[0], gap=raw[1])
        pair = Pair(raw[2], raw[3])
        if not point:
            r = recover(i, v, pair)
            print(i, r["status"], r["qMax"], flush=True)
            retry.append(r)
        elif (
            point[0] >= 19
            and min(point[1:3]) >= 0.45
            and point[4] ** 2 >= 0.09 * K * point[3]
        ) or i in (45, 49):
            r = design("edge", Cell, v, pair, mesh=FINER)
            near.append(dict(i=i, **r))
            print(i, r.get("room"), r.get("eta"), flush=True)
    for i, tag, kind, v in [
        (-1, "wide", Cell, WIDE),
        (-2, "sheet", Plane, replace(WIDE, wall=0.145)),
    ]:
        r = design(tag, kind, v, EYES, mesh=FINER)
        near.append(dict(i=i, **r))
        print(tag, r.get("room"), r.get("eta"), flush=True)
    table("near", near)
    table("retry", retry)
    save("edge", dict(mesh=FINER, near=near, retry=retry), digits=11)


if __name__ == "__main__":
    main()
