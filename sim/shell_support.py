"""A prescribed orbit is distinct from a true pendulum.
Verify the change of tangent frame against the full energy, and
re-equilibrate every normal translation when estimating the load limit.
"""

import numpy as np
from .shell_files import save, table, MG
from .shell_modes import (
    TYPES,
    fixed,
    total,
    reaction,
    shift_charge,
    wall_distance,
    Plane,
    THIN,
    FINE,
)


def check(name, cls, v, pair, sd, q, mesh):
    f = cls(v, pair, sd, -1.0, mesh)
    z = fixed(f, q, xtol=1e-13)
    centre = reaction(f, z)
    bend = 0 if cls is Plane else centre["traction"] / v.orbit
    base = total(centre)
    d = 0.0004
    for mode in (False, True):
        mid = shift_charge(f, z, d, mode)
        arc = 2 * (total(mid) - base) / d**2
        for length in (0.0, 20.0, 100.0, 500.0):
            # L=0 here indicates rectilinear translation at constant height.
            rise = d * d / (length + np.sqrt(length**2 - d * d)) if length else 0.0
            orbit = np.hypot(v.orbit - rise, d)
            offset = -rise if cls is Plane else orbit - v.orbit
            ds = d if cls is Plane else orbit * np.arctan2(d, v.orbit - rise)
            frame = cls(wall_distance(cls, v, offset), pair, sd, -1.0, mesh)
            at = fixed(frame, q, z, 1.0e-13)
            end = shift_charge(frame, at, ds, mode)
            full = 2 * (total(end) - base + MG * rise) / d**2
            fall = (MG + centre["traction"]) / length if length else 0
            pred = arc - bend + fall
            yield dict(
                name=name,
                order=mesh.degree,
                isolated=mode,
                step=d,
                length=length,
                arc=arc,
                turn=bend,
                load=fall,
                estimate=pred,
                direct=full,
                error=full - pred,
            )


def envelope(name, cls, v, pair, sd, q, mesh, dx):
    old = None
    for i in range(round(24 / dx) + 1):
        down = dx * i
        f = cls(wall_distance(cls, v, down * 0.001), pair, sd, -1.0, mesh)
        old = fixed(f, q, old, 1.0e-12)
        info = reaction(f, old)
        e = f.slope(old)[0][0]
        yield dict(name=name, order=mesh.degree, down=down, e=e, **info)
        if info["room"] <= 20 or e <= 0:
            break


def main():
    path = []
    scan = []
    for opts in TYPES:
        for mesh, dx in [(THIN, 0.2), (FINE, 0.1)]:
            a = list(check(*opts, mesh))
            print(
                opts[0],
                mesh.degree,
                "max error",
                max(abs(r["error"]) for r in a),
                flush=True,
            )
            path.extend(a)
            b = list(envelope(*opts, mesh, dx))
            print(opts[0], len(b), b[-1], flush=True)
            scan.extend(b)
    table("paths", path)
    table("support", scan)
    save("support", dict(paths=path, scan=scan))


if __name__ == "__main__":
    main()
