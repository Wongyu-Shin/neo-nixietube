"""Compare the motion from one stationary off-centre winding."""

from pathlib import Path
import sys
import json
from dataclasses import replace
from math import pi
from time import monotonic

import numpy as np
from .single import setup, signal, drive, Winding, MID, FINE, HIGH
from .rockstudy import numbers

BASE = Winding()
BUDGET = 1.25
# Include pinned and partly mobile states. A 0.05 Hz step around the response peak.
FREQUENCIES = {
    "glass": [7.6, 7.8, 7.9, 8.0, 8.05, 8.1, 8.15, 8.2, 8.25, 8.3, 8.4, 8.5],
    "muscovite": [6.6, 6.8, 7.0, 7.1, 7.2, 7.25, 7.3, 7.35, 7.4, 7.45, 7.5, 7.55, 7.6, 7.7],
}


def material(folder, name):
    folder.mkdir(parents=True, exist_ok=True)
    records = []
    start = monotonic()

    def apparatus(mesh, coil=BASE, **options):
        q = setup(folder, name, mesh, coil, **options)
        q.errMag = q.base.residual(4500)[0]
        print(
            "field",
            name,
            mesh[0],
            coil.shift,
            coil.mu,
            q.frequency,
            q.errMag,
            round(monotonic() - start),
            flush=True,
        )
        return q

    default = "quiet" if name == "muscovite" else "none"

    def run(q, tag, speed, power=BUDGET, order=4, seam=default, keep=False, **changes):
        F, info = signal(q, speed, order=order, power=power)
        # Halve the step when the implicit capillary solve fails to converge.
        # The new calculation starts at rest and the CSV records the actual rate.
        p = q.mesh[-1]
        if tag == "seam" and power == 4.0:
            p *= 2
        while True:
            try:
                stat, out, widths = drive(q, F, speed, seam, per=p, **changes)
                break
            except ArithmeticError as exc:
                if exc.args[0][0] != "area" or p >= 4 * q.mesh[-1]:
                    raise
                p *= 2
        c = q.base.c
        stat.pop("farthest")
        stat.update(info)
        n, m, r, b, _ = q.mesh
        stat.update(
            material=name,
            group=tag,
            shift=c.shift,
            gap=c.gap,
            mu=c.mu,
            arcs=2 * n,
            levels=m,
            radial=r,
            cells=b,
            per=p,
            cut=q.cut,
            postPanels=len(q.base.g.area),
            samples=q.samples,
            residual=q.errMag,
            pinned=q.frequency,
            circumference=2 * pi * q.metal.radius,
            rest=q.top[-1] * 1e3,
        )
        if keep:
            assert (2 * p) % 96 == 0
            idx = np.arange(96) * ((2 * p) // 96)
            hist = out[0][-2 * p - 1 : -1]
            h = q.trace(hist)
            # Boundary travel is sampled at the full integration rate.
            z = h[idx] + stat["rest"]
            spec = np.einsum("tkl,krl->trk", hist[idx], q.modes) * 1.0e3
            spec[:, :, 0] += q.top * 1e3
            record = dict(
                wall=z,
                widths=widths,
                theta=np.degrees(pi * (np.arange(n) + 0.5) / n),
                centre=spec[:, 0, 0],
            )
            stat["film"] = record
            np.savez(
                folder / (name + "-" + str(power).replace(".", "_") + ".npz"),
                r=q.x * 1000,
                weights=spec,
                t=idx / p,
                wall=z,
            )
        records.append(stat)
        print(
            tag,
            name,
            n * 2,
            speed,
            power,
            order,
            seam,
            *(
                round(stat[k], 6)
                for k in ["mean", "peak", "whole", "drift", "above01", "above05", "face0"]
            ),
            round(monotonic() - start),
            flush=True,
        )
        return stat

    def save():
        (folder / (name + ".json")).write_text(json.dumps(numbers(records), allow_nan=False))

    q = apparatus(MID)
    centers = []
    for power in (BUDGET, 4.0):
        band = FREQUENCIES[name]
        if power == 4:
            band = np.around(
                np.arange(7.3, 8.21, 0.1) if name == "glass" else np.arange(6.3, 7.41, 0.1), 2
            )
        points = [run(q, "band", float(hz), power) for hz in band]
        best = max(points, key=lambda x: x["mean"])
        centers.append(best["speed"])
        save()
    del q
    q = apparatus(FINE, samples=12)
    peaks = []
    for power, center in zip((BUDGET, 4.0), centers):
        points = [run(q, "detail", round(center + i * 0.05, 2), power) for i in range(-3, 4)]
        choice = max(points, key=lambda x: x["mean"])
        f = choice["speed"]
        peaks.append(f)
        run(q, "film", f, power, keep=True)
        for order in [1, 2, 8]:
            run(q, "order", f, power, order)
        if name == "muscovite":
            for seam in ("none", "ends", "quiet") if power == 4.0 else ("none", "ends"):
                run(q, "seam", f, power, seam=seam)
            run(q, "broad", f, power, width=4)
        run(q, "adhesion", f, power, window=2.0)
        run(q, "damping", f, power, loss=0.02)
        save()
        run(q, "duration", f, power, cycles=72)
        save()
    del q

    for c, tag in [
        (replace(BASE, shift=0.0), "centred"),
        (replace(BASE, mu=1.0), "air"),
        (replace(BASE, mu=30.0), "mu"),
        (replace(BASE, gap=10.0), "gap"),
        (replace(BASE, shift=8.0), "near"),
        (replace(BASE, shift=12.0), "far"),
    ]:
        q = apparatus(MID, c)
        for w, f in zip((BUDGET, 4.0), peaks):
            run(q, tag, f, w)
        del q
        save()
    q = apparatus(HIGH, cut=11, samples=16, nt=64, res=(16, 18, 4))
    for w, f in zip((BUDGET, 4.0), peaks):
        run(q, "mesh", f, w)
        save()


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    for wall in sys.argv[2:] or list(FREQUENCIES):
        material(folder / wall, wall)
