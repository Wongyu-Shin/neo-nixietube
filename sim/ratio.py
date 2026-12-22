"""Three drive pads, two current pickups on the external board.

Two time snapshots use a common mass. The older state can have either contact
pinned independently. The same gas and supports are assumed throughout.
No transfer of charge or motion dynamics are prescribed by this calculation.
"""

from dataclasses import dataclass, replace
from functools import lru_cache
import numpy as np

from .bridge import bridge
from .rim_board import Board, pattern
from .rim import refined
from .rings import Cell


@lru_cache(maxsize=256)
def frozen(h, mass, gravity, r0, r1):
    return bridge(h, mass=mass, gravity=gravity, points=1001, fixed=(r0, r1))


@dataclass(frozen=True)
class Posed(Cell):
    pins: tuple[float, float] | None = None

    def state(self, h):
        if self.pins is not None and h == self.height:
            return frozen(h, self.mass, self.gravity, *self.pins)
        return super().state(h)


@dataclass(frozen=True)
class Gap(Board):
    # Uniform and quartic changes at each interface, in micrometres. Positive
    # is outwards from the glass on *both* sides. PCB is translated locally.
    offset: tuple[float, float] = (0.0, 0.0)
    sag: tuple[float, float] = (0.0, 0.0)

    def attach(self, m, points, tri, eps, index, flip=False):
        n = len(points)
        x, cells, er, labels = super().attach(m, points, tri, eps, index, flip)
        if not any((*self.offset, *self.sag)):
            return x, cells, er, labels
        if self.gap == 0:
            raise ValueError("a moving air gap requires clearance")
        r, z = x[n:].T
        i = (z > 0).astype(int)
        depth = np.where(i == 0, -z, z - m.cell.height) - m.cell.thickness
        if depth.min() <= 0:
            raise ArithmeticError("unexpected board point")
        shift = (
            np.take(self.offset, i)
            + np.take(self.sag, i) * np.maximum(0, 1 - (r / 8) ** 2) ** 2
        ) * 0.001
        if np.min(self.gap + shift) <= 0:
            raise ValueError("board meets glass")
        z += (2 * i - 1) * shift * np.minimum(1, depth / self.gap)
        return x, cells, er, labels


def pose(c, x=0.0, y=0.0, fall=0.0):
    """Earlier snapshot with a smaller gap and larger contact radii in µm."""
    if min(x, y, fall) < 0 or c.height - 0.001 * fall <= c.start:
        raise ValueError("earlier snapshot")
    r = c.state(c.height)["points"][[0, -1], 0] + 0.001 * np.array([x, y])
    return Posed(**vars(replace(c, height=c.height - 0.001 * fall)), pins=tuple(r))


def matrix(c, pcb=Gap(), depth=7, flip=False):
    return refined(c, depth, 0.014, flip, True, pcb, 4.0)


def ratios(d):
    f = d.F
    return np.array(
        [f[1, 3] / f[0, 3], f[4, 0] / f[3, 0], f[2, 3] / f[0, 3], f[5, 0] / f[3, 0]]
    )


def standard(level=1.25, h=1.08):
    return replace(pattern(level), height=h)


def channels(d):
    """Nine positive mutual-capacitance coefficients in fF. Rows by pickup."""
    return -1000 * d.F[:3, 3:].ravel()


def ports(p, prefix="c"):
    return {f"{prefix}{i}{j}": v for (i, j), v in zip(np.ndindex(3, 3), p)}


def prior(c, age, x, y, dz, shifts, board, depth=8, flip=False):
    # A coaxial older droplet of equal volume. Reject endpoint states with
    # angles outside the two hysteresis windows or larger than the start.
    a = pose(c, x, y, dz)
    old = a.state(a.height)
    state = c.state(c.height)
    angles = np.array([old["theta"], old["top"]])
    wet = c.state(c.start)["points"][[0, -1], 0] - old["points"][[0, -1], 0]
    if (
        np.min(wet) < -1e-8
        or np.any(angles > np.array(c.start_angles) + 1e-6)
        or np.any(angles < np.array([c.angle, c.top_angle]) - 1e-6)
    ):
        return None
    b = replace(board, offset=tuple(shifts[:2]), sag=tuple(shifts[2:]))
    d = matrix(a, b, depth, flip)
    return dict(
        age=age,
        x=x,
        y=y,
        dz=dz,
        lo=shifts[0],
        hi=shifts[1],
        bow=shifts[2],
        roof=shifts[3],
        theta=angles[0],
        top=angles[1],
        volume=abs(old["measured"] - state["measured"]),
        **ports(channels(d), "p"),
    )


def draws(idx):
    # Per 100 microseconds, in micrometres. Rates of the earlier-to-now
    # secants, not a trajectory or independent instantaneous velocities.
    m = np.zeros(4)
    for age in (25, 100, 300):
        k = age / 100
        yield "both", age, 15 * k, 15 * k, 6.7 * k, m
        yield "fixed", age, 0.0, 0.0, 10 * k, m
    for x, y in [(0.0, 20.0), (20.0, 0.0), (20.0, 20.0)]:
        yield "side", 100, x, y, 10.0, m
    # Stressed earlier snapshots: allow the air layer to move by 0.1 µm
    # uniformly and/or with a centre excursion up to 0.1 µm per 100 µs.
    g = np.random.default_rng(4721 + idx)
    for j in range(7):
        age = [10, 25, 50, 75, 100, 200, 300][j]
        k = age / 100
        z = g.uniform(0, 10) if j % 2 else 10.0
        xy = g.uniform(0, min(20.0, 2.29 * z), 2)
        if j % 3 == 0:
            xy[j % 2] = 0.0
        edge = g.choice([-1.0, 1.0], 4) if j % 2 == 0 else g.uniform(-1.0, 1.0, 4)
        yield "test", age, *(xy * k), z * k, 0.10 * k * edge


def scenarios():
    from .rim_board import challenge

    for idx, (key, c, h, p, depth, flip) in enumerate(challenge()):
        if p.gap <= 0.020001:
            yield idx, key, replace(c, height=h), Gap(**vars(p)), depth, flip


def sample(job):
    idx, key, c, b, depth, flip = job
    d = matrix(c, b, depth, flip)
    cur = dict(
        idx=idx,
        group=key,
        h=c.height,
        gap=b.gap,
        t=c.thickness,
        k=c.k,
        r=d.mesh.cur[0],
        s=d.mesh.cur[1],
        **ports(channels(d)),
    )
    rows = []
    for tag, age, x, y, z, shift in draws(idx):
        a = prior(c, age, x, y, z, shift if b.gap else np.zeros(4), b, depth, flip)
        if a is not None:
            rows.append(dict(tag=tag, **cur, **a))
    return rows


def study(jobs=1):
    from multiprocessing import get_context
    from .feedback_report import csvfile

    items = []
    work = list(scenarios())
    with get_context("spawn").Pool(jobs) as pool:
        for i, x in enumerate(pool.imap(sample, work)):
            items.extend(x)
            if i % 20 == 0:
                print(i, len(items), flush=True)
    csvfile("ratio-history", items)
    print("states", len(work), "pairs", len(items), flush=True)


if __name__ == "__main__":
    import argparse

    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    study(cli.parse_args().jobs)
