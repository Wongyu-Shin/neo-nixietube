"""What the outside of a sealed, oil-filled cell can detect.

Separate three observables: free charge on the drop, free charge at
glass/oil boundaries, and the integrated signal supplied by a grounded
lead. Instantaneous changes of geometry move electrode charge but do
not teleport free charge. Piecewise holds use exact modal relaxation.
"""

from __future__ import annotations

from dataclasses import replace
import numpy as np

from .oil_shell import Jar, tau
from .orbit_stop import TARGETS
from .feedback_report import csvfile

TRIAL = Jar(pitch=0.15)
TIMES = np.array(TARGETS)
TAU = tau(TRIAL.oil, 1.0)
SPEEDS = np.array([TAU, 100 * TAU, 10000 * TAU, np.inf])
STILL_TIMES = np.array(
    [
        0.0,
        1.0,
        5.0,
        10.0,
        30.0,
        60.0,
        120.0,
        300.0,
        600.0,
        1800.0,
        3600.0,
        10800.0,
        28800.0,
        86400.0,
    ]
)


def basis(wall):
    m = np.zeros(wall.size)
    m[-1] = 1.0
    return np.column_stack((m, m - wall.ring(), m - wall.ring(0, 1.0)))


def table_row(pose):
    w = pose.weight()
    q = basis(pose.wall)
    z = pose.potentials(q)
    return dict(
        n=pose.count,
        metal=w[:, -1],
        pair=-(w @ q[:, 1]),
        disk=-(w @ q[:, 2]),
        potential=z[-1, :],
        energy=0.5 * np.diag(q.T @ z),
        sumError=abs(w.sum(axis=0) - 1).max(),
    )


def geometry():
    rows = []
    for h in (0.32, 0.20, 0.15, 0.12, 0.09, 0.07):
        for rev in (False, True):
            b = replace(TRIAL, pitch=h, reverse=rev).frame()
            v = table_row(b.pose(28800.0))
            rows.append(
                dict(
                    step=h,
                    flip=rev,
                    unknown=b.size,
                    tri=v["n"],
                    metal=v["metal"][1],
                    disk=40000 * v["pair"][0],
                    ring=40000 * v["pair"][1],
                    outer=40000 * v["pair"][2],
                    case=40000 * v["pair"][3],
                    err=v["sumError"],
                )
            )
    csvfile("orbit-memory-mesh", rows)
    return rows


def packet(time, port, source, signal, passed, q, charge, oil, glass):
    metal = np.exp(-time / oil) * source[-1]
    total = np.exp(-time / glass) * source.sum(axis=0)
    delta = charge - port
    err = max(
        abs(q[-1] - metal).max(),
        abs(q.sum(axis=0) - total).max(),
        abs(signal.sum(axis=0)).max(),
        abs(delta + passed - signal).max(),
    )
    return dict(
        t=time,
        m=metal,
        total=total,
        interface=total - metal,
        delta=delta,
        passed=passed,
        signal=signal,
        error=err,
    )


def hold(pose, oil, glass, times=STILL_TIMES):
    init = basis(pose.wall)
    w = -pose.weight()
    p = w @ init
    modes = pose.modes()
    rows = []
    for seconds in times:
        new, lead, through = modes.step(init, seconds, oil, glass)
        rows.append(packet(seconds, p, init, lead, through, new, w @ new, oil, glass))
    return rows


def advance(modes, weights, times, q, oil, glass, side=0.5):
    """Dwell in the old state for a fraction of each time interval,
    jump to the new geometry (same boundary charges), dwell there.
    """
    passed = np.zeros((4, q.shape[1]))
    signal = passed.copy()
    t0 = times[0]
    start = q.copy()
    first = weights[0] @ q
    out = [
        packet(0.0, first, start, signal.copy(), passed.copy(), q, first, oil, glass)
    ]
    for i, dt in enumerate(np.diff(times)):
        q, dQ, p = modes[i].step(q, dt * side, oil, glass)
        signal += dQ + (weights[i + 1] - weights[i]) @ q
        passed += p
        q, dQ, p = modes[i + 1].step(q, dt * (1 - side), oil, glass)
        signal += dQ
        passed += p
        out.append(
            packet(
                times[i + 1] - t0,
                first,
                start,
                signal.copy(),
                passed.copy(),
                q,
                weights[i + 1] @ q,
                oil,
                glass,
            )
        )
    return out


def history(poses, kind):
    modes = [p.modes() for p in poses]
    weights = [-p.weight() for p in poses]
    still = kind == "fixed"
    if still:
        modes = modes * len(STILL_TIMES)
        weights = weights * len(STILL_TIMES)
    times = STILL_TIMES if still else TIMES
    start = basis(poses[0].wall)
    packed = []
    rows = []
    for i, oil in enumerate(SPEEDS):
        for j, glass in enumerate(SPEEDS):
            q = advance(modes, weights, times, start, oil, glass)
            if not still:
                left = advance(modes, weights, times, start, oil, glass, 0.0)
                right = advance(modes, weights, times, start, oil, glass, 1.0)
            data = []
            for k, val in enumerate(q):
                difference = (
                    0.0
                    if still
                    else max(
                        abs(x[k]["signal"] - val["signal"]).max() for x in (left, right)
                    )
                )
                data.append(
                    dict(
                        time=val["t"],
                        signal=val["signal"][:3, 0],
                        delta=val["delta"][:3, 0],
                        passed=val["passed"][:3, 0],
                        change=difference,
                    )
                )
                for u in range(3):
                    rows.append(
                        dict(
                            kind=kind,
                            oil=oil,
                            glass=glass,
                            basis=u,
                            time=val["t"],
                            metal=val["m"][u],
                            wall=val["interface"][u],
                            total=val["total"][u],
                            error=val["error"],
                            sensitivity=difference,
                            **{
                                key + str(a): val[key][a, u]
                                for key in ("signal", "passed", "delta")
                                for a in range(4)
                            },
                        )
                    )
            packed.append(dict(oil=i, glass=j, data=data))
    return packed, rows


def figures(kind, x, pose, **extra):
    row = table_row(pose)
    return dict(kind=kind, x=x, **extra, **row)


def flat(data):
    for d in data:
        row = {}
        for key, v in d.items():
            if isinstance(v, np.ndarray):
                for i, u in enumerate(v):
                    row[key + str(i)] = u
            else:
                row[key] = v
        yield row


def run():
    from .pulse_report import write

    wall = TRIAL.frame()
    poses = [wall.pose(t) for t in TIMES]
    still, h0 = history([poses[-2]], "fixed")
    moving, h1 = history(poses, "moving")
    csvfile("orbit-memory-charge", h0 + h1)
    print("motion", len(h0 + h1), max(r["error"] for r in h0 + h1), flush=True)
    series = [figures("seconds", x, v) for x, v in zip(TIMES, poses)]
    balls = [
        figures("center_mm", z, wall.pose(ball=z)) for z in np.arange(2.25, 6.76, 0.25)
    ]
    floors = [
        figures("glass_mm", th, replace(TRIAL, thick=th).frame().pose(28800.0))
        for th in (0.5, 1.0, 1.5, 2.0, 2.5, 3.0)
    ]
    csvfile("orbit-memory-fields", list(flat(series + balls + floors)))
    mesh = geometry()
    write(
        "orbit-memory",
        dict(
            mesh=mesh,
            series=series,
            balls=balls,
            floors=floors,
            still=still,
            moving=moving,
            tau=TAU,
            error=max(r["error"] for r in h0 + h1),
        ),
    )
    print("completed", len(mesh), flush=True)


if __name__ == "__main__":
    run()
