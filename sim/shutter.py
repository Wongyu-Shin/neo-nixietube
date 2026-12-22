"""Can a moving backing preserve charge during the slide, then release the field?

Freeze the drop after a 4 mm slide and change only the dielectric below it.
Electrostatic work supplied during retraction is explicit in the energy balance.
Integrate surface return with piecewise constant electrostatic kernels evaluated
at the midpoints of plate motion. There is no discharge in this solver.
"""

from pathlib import Path
import argparse
import json
import numpy as np
from .sliding import Grid, Pose
from .crosscheck import rate_bound, advance

TIMES = np.array([0.0, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0, 200.0])
CONTACTS = [0.0, 0.5, 5.0, np.inf]
NEAR = 0.05
FAR = 1.6


def grid(step, gap):
    return Grid(step=step, glass=0.15, backing=(gap, 0.85, 4.6))


def evolve(pose, q, dt):
    links = [pose.conductance(value) for value in CONTACTS]
    after = advance(pose.H, links, rate_bound(pose.grid.model), q, dt)
    # A blocked perimeter and the outer edges both have no DC return.
    assert np.max(abs(after[:, -1].sum(axis=0) - q[:, -1].sum(axis=0))) < 1e-7
    return after


def energy(pose, q):
    v = (pose.H @ q.reshape(len(q), -1)).reshape(q.shape)
    return (v * q).sum(axis=0)


def slide(g, times):
    q = np.zeros((g.size, len(CONTACTS), len(times)))
    previous = g.footprint(-g.duration_mm)
    swept = np.zeros(g.size, dtype=bool)
    for n in range(1, g.steps + 1):
        pose = Pose(g, (n - g.steps) * g.step, factor=False)
        sites = previous & ~pose.wet
        assert not (sites & swept).any()
        swept |= sites
        q[pose.wet] = 0.0
        q[sites] -= g.step**2
        dt = times / g.steps * (0.5 if n == g.steps else 1.0)
        q[pose.free] = evolve(pose, q[pose.free], dt)
        previous = pose.wet
        print("slide", g.step, g.backing[0], n, flush=True)
    strip = np.zeros_like(g.sites)
    strip[g.indices] = swept
    result = q[pose.free]
    assert np.max(abs(result[:, :, 0].sum(axis=0) + g.step**2 * swept.sum())) < 1.0e-7
    return result, pose, strip


def change(near, far, initial, times, panels):
    # Strang-like midpoint for the gap, exact-in-time to solver tolerance
    # for the linear operator at each fixed midpoint.
    step = near.grid.step
    q = initial
    old = energy(near, q)
    loss = np.zeros_like(old)
    work = np.zeros_like(old)
    for i in range(panels):
        gap = NEAR + (FAR - NEAR) * (i + 0.5) / panels
        p = Pose(grid(step, gap), 0.0, factor=False)
        assert np.array_equal(near.free, p.free)
        before = energy(p, q)
        work += before - old
        q = evolve(p, q, times / panels)
        old = energy(p, q)
        loss += before - old
        assert (before - old).min() > -1.0e-7
    final = energy(far, q)
    work += final - old
    assert np.max(abs(final + loss - energy(near, initial) - work)) < 1.0e-7
    return q, work, loss


def save_field(pose, strip, q, file):
    sim = pose.solve_gas(q, strip)
    m = sim["model"]
    from scipy.ndimage import binary_fill_holes

    gas = np.ascontiguousarray(sim["phi"][m.wall :].transpose(0, 2, 1))
    mask = np.zeros_like(gas, dtype=np.uint8)
    i, j, k = sim["boundary"].T
    mask[k - m.wall, j, i] = mask[k - m.wall, m.ny - j, i] = 1
    mask[:] = binary_fill_holes(mask.astype(bool))
    full = strip.T.copy()
    full |= full[::-1].copy()
    np.savez(file, gas=gas, metal=mask, free=full, x=m.x, y=m.y, z=m.z[m.wall :])


def compute(folder, step=0.2, panels=12):
    qa, near, strip = slide(grid(step, NEAR), TIMES)
    qb, far, stripb = slide(grid(step, FAR), TIMES)
    assert np.array_equal(strip, stripb)
    area = strip.sum() * step**2 * 2
    # Prescribed *generated* charge per newly uncovered point. All
    # reported pC and nJ below include subsequent return and spreading.
    sigma = 100.0 / area
    qa *= sigma
    qb *= sigma
    hold = TIMES * 0.2
    qc, w, d = change(near, far, qa, hold, panels)
    states = dict(
        near=(near, evolve(near, qa, hold)),
        far=(far, evolve(far, qb, hold)),
        move=(far, qc),
    )
    results = []
    for key, (pose, q) in states.items():
        pot = (pose.H @ q.reshape(len(q), -1)).reshape(q.shape)
        peak = -pot.min(axis=0)
        E = energy(pose, q)
        start = energy(far, qb) if key == "far" else energy(near, qa)
        for i, _ in enumerate(CONTACTS):
            for j, ms in enumerate(TIMES):
                record = dict(
                    key=key,
                    contact=i,
                    slide_ms=ms,
                    hold_ms=hold[j],
                    area=area,
                    startEnergy=start[i, j] / 1000.0,
                    energy=E[i, j] / 1000.0,
                    peak=peak[i, j],
                    charge=-2 * q[:, i, j].sum(),
                    work=w[i, j] / 1000.0 if key == "move" else 0.0,
                    dissipation=d[i, j] / 1000.0
                    if key == "move"
                    else (start[i, j] - E[i, j]) / 1000.0,
                )
                assert (
                    abs(
                        record["energy"]
                        - record["startEnergy"]
                        - record["work"]
                        + record["dissipation"]
                    )
                    < 1.0e-8
                )
                results.append(record)
                if (
                    step == 0.2
                    and panels == 12
                    and i == 1
                    and ms in (0.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0)
                ):
                    save_field(
                        pose,
                        strip,
                        q[:, i, j],
                        folder / f"drop-cycle-{key}-{int(ms)}.npz",
                    )
    (folder / f"cycle-{step:g}-{panels}.json").write_text(json.dumps(results) + "\n")
    for j, ms in enumerate(TIMES):
        print(
            "baseline",
            ms,
            [
                (
                    r["key"],
                    round(r["peak"], 1),
                    round(r["energy"], 3),
                    round(r["charge"], 3),
                )
                for r in results
                if r["contact"] == 1 and r["slide_ms"] == ms
            ],
            flush=True,
        )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--step", type=float, default=0.2)
    p.add_argument("--panels", type=int, default=12)
    compute(**vars(p.parse_args()))
