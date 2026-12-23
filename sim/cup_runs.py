"""Build the two-pickup library in travelling coordinates.

Each row is a fresh electrostatic solve including the carrier bodies and
the floating metal. The motion clock and charge history are applied later.
"""

from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import argparse
import numpy as np
from .cup_field import solve
from .cup_shape import Tubes, profile

# Distances measured from the first exposed point of each support stem.
STEM = np.arange(0.0, 60.001, 0.25)
FACE = np.linspace(0, 2, 41)
POSITIONS = np.arange(0.0, 49.001, 0.25)
SCANS = dict(
    base={},
    large=dict(swell=1.1),
    slim=dict(swell=0.90),
    post=dict(post=0.55, silica=4.6, bore=3.15),
    small=dict(post=0.45, silica=3.5, bore=3.05),
    late=dict(image=288),
    early=dict(image=275),
    wide_slot=dict(slot=0.7, guard=20.8),
    narrow_slot=dict(slot=0.3, guard=21.2),
    sleeve_small=dict(chuck=0.95),
    sleeve_large=dict(chuck=1.05),
    thin_disc=dict(thickness=0.40),
    thick_disc=dict(thickness=0.6),
)
SAMPLE = np.r_[
    np.arange(0.0, 16.0, 2.0),
    np.arange(16.0, 35.001, 0.5),
    np.arange(36.0, 50.0, 2.0),
    49.0,
]
CHECKS = (0.0, 24.0, 25.0, 26.0, 27.0, 28.0, 49.0)
REFINE = (2.1, 1.35, 0.9, 0.57)


def edge_trace(sol, t, travel, upper):
    """Sample all other exposed edges from the front corner to the stem.
    The lower face is measured separately. The upper annulus starts at
    the rim of the liquid. A point adjacent to the conductor can have
    an indistinguishable weighting coefficient.
    """
    p = profile(t.image, t.swell, t.flex)
    r, z = sol.xy.T
    z0 = t.offset + (travel + p[-1, 1] if upper else -travel)
    u = (z - z0) * (1.0 if upper else -1.0)
    ri = p[-1, 0] if upper else t.glass
    ro = t.holder if upper else t.glass
    thick = t.thickness + (t.tape if upper else 0.0)
    seq = [
        (r, u, ri, ro),
        (u, r - ro, 0.0, thick),
        (ro - r, u - thick, 0.0, ro - t.post),
    ]
    samples = []
    for x, y, a, b in seq:
        if b - a < 1.0e-7:
            continue
        ix = np.where((abs(y) < 1.0e-7) & (x >= a - 1.0e-7) & (x <= b + 1.0e-7))[0]
        ix = ix[np.argsort(x[ix])]
        if not np.allclose(x[ix][[0, -1]], [a, b], rtol=0, atol=1.0e-7):
            raise ArithmeticError("Surface trace missing endpoint")
        samples.append(
            np.array(
                [np.interp(np.linspace(a, b, 13), x[ix], w) for w in sol.weights[ix].T]
            )
        )
    return np.column_stack(samples)


def solution(job):
    key, t, x, pitch = job
    sol = solve(t, x, pitch=pitch)

    # Respect the exact endpoints of both rods. Every tabulated contamination
    # site stays on the same piece of silica throughout the stroke.
    def stem(upper):
        a = sol.trace(upper)
        if not upper:
            a = a[::-1]
        d = abs(a[:, 0] - a[0, 0])
        if t.exposed is None and d[-1] < STEM[-1]:
            raise ValueError("Short post")
        # A point in the metal socket is not a free shaft charge site.
        return np.array([np.interp(STEM, d, w, right=0.0) for w in a[:, 1:].T])

    face = np.array(
        [np.interp(FACE, sol.xy[sol.face, 0], w) for w in sol.weights[sol.face].T]
    )
    return key, dict(
        x=x,
        voltage=sol.C[3, 3],
        drive=sol.chuck(),
        pad=sol.plate(),
        inner=sol.plate(1.212174 / np.sqrt(2)),
        metal=sol.liquid,
        lower=stem(False),
        upper=stem(True),
        face=face,
        back=edge_trace(sol, t, x, False),
        crown=edge_trace(sol, t, x, True),
        limits=sol.limits(),
        K=sol.K,
        mesh=len(sol.xy),
        residual=sol.residual,
    )


def program(socket=False):
    for name, values in SCANS.items():
        t = Tubes(exposed=26.0 if socket else None, **values)
        for x in POSITIONS if name == "base" else SAMPLE:
            yield name, t, x, 1.35
    for pitch in REFINE:
        if pitch == 1.35:
            continue
        for x in CHECKS:
            yield str(pitch), Tubes(exposed=26.0 if socket else None), x, pitch


def build(root, jobs, socket=False):
    if jobs < 1:
        raise ValueError("Choose at least one solver")
    root.mkdir(parents=True, exist_ok=True)
    tasks = list(program(socket))
    print(len(tasks), "field solves", flush=True)

    def collect(results):
        sets = {}
        for j, (name, row) in enumerate(results):
            if not np.isfinite(row["residual"]) or row["residual"] >= 1e-9:
                raise ArithmeticError(f"Check solve {j}")
            sets.setdefault(name, []).append(row)
            if (j + 1) % 50 == 0:
                print(j + 1, name, flush=True)
        for key, rows in sets.items():
            table = {k: np.array([r[k] for r in rows]) for k in rows[0]}
            np.savez_compressed(root / (key + ".npz"), **table)

    if jobs == 1:
        collect(map(solution, tasks))
    else:
        with ProcessPoolExecutor(jobs) as pool:
            collect(pool.map(solution, tasks, chunksize=2))


def load(root, key="base"):
    with np.load(Path(root) / (key + ".npz")) as archive:
        return {k: archive[k] for k in archive.files}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("directory", type=Path)
    ap.add_argument("--jobs", type=int, default=1)
    ap.add_argument(
        "--socket",
        action="store_true",
        help="Replace the rear part of each silica stem with a reference conductor",
    )
    args = ap.parse_args()
    build(args.directory, args.jobs, args.socket)
