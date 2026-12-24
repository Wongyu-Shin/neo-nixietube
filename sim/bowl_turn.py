"""Bound the tangential acceleration missing from a central force and passive resistance.

All estimates are conditional on a planar, fixed-origin view, a bound on
the proxy centre during the drop, a bound on the angular error in the
trough, and a continuous range for the centre radius. See the 'turn'
chapter for the one-sided angular momentum inequality.
"""

from pathlib import Path
import json
import numpy as np
from .bowl_trace import load, fit_wall
from .bowl_report import APP, save, table
from .bowl_energy import G
from .bowl_sources import time_ms


def falling(f, cut=146):
    # Within the window the drop stays near x=245 and reaches y=200..431.
    # Search down from the top, using only components that cross the central corridor.
    image = f[:475, 124:385]
    dark = image < cut
    y = np.flatnonzero((dark[:, 100:150]).sum(1) > 10)
    if not len(y):
        raise ValueError("Missing leading edge")
    bottom = y[-1]
    lo = bottom - 88
    hi = bottom + 1
    q = dark[lo:hi]
    x = np.arange(len(q[0]))
    left = 122 - np.argmax(~q[:, 122::-1], axis=1) + 1
    right = 122 + np.argmax(~q[:, 122:], axis=1) - 1
    r = np.arange(len(q))
    column = left.clip(1, len(x) - 2)
    h = right.clip(1, len(x) - 2)
    v = image[lo:hi].astype(float)
    low = column - (cut - v[r, column]) / np.maximum(1, v[r, column - 1] - v[r, column])
    high = h + (cut - v[r, h]) / np.maximum(1, v[r, h + 1] - v[r, h])
    # Require the measurement band to bracket the centre line.
    if left[:75].min() <= 1 or right[:75].max() >= len(x) - 2 or not q[:70, 122].all():
        raise ValueError(
            f"Window clips the drop {bottom} {left[:75].min()} {right[:75].max()}"
        )
    mids = (low + high) / 2 + 124
    center = mids[:75].mean()
    z = np.arange(max(128, int(center - 0.38 * 95)), min(382, int(center + 0.38 * 95)))
    a = f[bottom - 30 : bottom + 3, z].astype(float)
    i = len(a) - np.argmax(a[::-1] < cut, axis=0) - 1
    j = np.arange(len(z))
    if np.any((i <= 0) | (i >= len(a) - 1)):
        raise ValueError("Tip threshold outside window")
    drift = bottom - 30 + i + (cut - a[i, j]) / (a[i + 1, j] - a[i, j])
    cf = np.polyfit(z - center, drift, 2)
    return [center, *[np.median(mids[k : k + 22]) for k in (0, 25, 50)], cf[-1]]


def accel_range(t, u, e, gravity):
    t = np.asarray(t)
    u = np.asarray(u)
    if e < 0 or gravity <= 0 or len(t) < 3 or np.any(np.diff(t) <= 0):
        raise ValueError("Check time, accuracy and projected gravity")
    # Affine trend u - a t^2/2 = x0+v0*t.
    i, j = np.triu_indices(len(t), 1)
    d = t[j] - t[i]
    slope = (u[j] - u[i]) / d
    m = (t[j] + t[i]) / 2
    radius = 2 * e / d
    # every low slope at k is <= every high slope at l:
    # slope_k - r_k - a*m_k <= slope_l + r_l - a*m_l
    # a*(m_k-m_l) >= slope_k - slope_l - r_k-r_l
    v = m[:, None] - m[None, :]
    b = slope[:, None] - slope[None, :] - radius[:, None] - radius[None, :]
    if np.any(b[abs(v) < 1e-12] > 1e-11):
        return None
    lo = max(-gravity, (b[v > 1e-12] / v[v > 1e-12]).max())
    hi = min(gravity, (b[v < -1e-12] / v[v < -1e-12]).min())
    return np.degrees(np.arcsin(np.array([lo, hi]) / gravity)) if lo <= hi else None


def need(t, u, theta, gravity):
    i, j = np.triu_indices(len(t), 1)
    d = t[j] - t[i]
    slope = (u[j] - u[i]) / d - gravity * np.sin(np.radians(theta)) * (t[i] + t[j]) / 2
    return np.max((slope[:, None] - slope[None, :]) / (2 / d[:, None] + 2 / d[None, :]))


def warrant(ms, phi, down, err, rlo=0.00225, rhi=0.00248):
    if err < 0:
        raise ValueError("Negative tolerance")
    a = np.asarray(phi)
    return window_bound(ms, a - err, a + err, down, rlo, rhi)


def window_bound(ms, low, high, down, rlo=0.00225, rhi=0.00248):
    """Support nonuniform deterministic intervals, including correlated ones."""
    g = G
    t = 0.001 * (np.asarray(ms) - ms[0])
    lo = np.radians(low)
    hi = np.radians(high)
    K = rhi / (2 * rlo**2)
    best = None
    if (
        not (len(lo) == len(hi) == len(t))
        or np.any(lo > hi)
        or rhi < rlo
        or rlo <= 0
        or np.any(np.diff(t) <= 0)
    ):
        raise ValueError("Bad angle or radius tolerance")
    for i in range(len(t) - 2):
        for j in range(i + 1, len(t) - 1):
            if lo[j] <= hi[i]:
                continue
            for k in range(j + 1, len(t)):
                delta = lo[j] - hi[k]
                if delta <= 0:
                    continue
                B = K * np.max(np.diff(t[i : k + 1])) ** 2
                if B * g >= 1:
                    continue
                U = hi[i : k + 1].max()
                q = delta / (K * ((t[k] - t[i]) ** 2 - (t[j] - t[i]) ** 2))
                raw = q - g * np.sin(min(np.pi / 2, U + B * q - np.radians(down)))
                if best is None or raw > best["net"]:
                    best = dict(
                        net=raw,
                        force=max(0.0, raw),
                        q=q,
                        i=i,
                        j=j,
                        k=k,
                        B=B,
                        U=np.degrees(U),
                        testAngle=np.degrees(U + B * q),
                        down_min=np.degrees(U + B * q - np.arcsin(min(1.0, q / g))),
                    )
    return best


def check_accel(t, x, e, gp):
    """Independent LP in launch coordinate, speed and horizontal acceleration."""
    from scipy.optimize import linprog

    tau = t - t[0]
    trial = np.column_stack((np.ones(len(t)), tau, tau**2 * 0.5))
    ans = []
    for side in (1, -1):
        result = linprog(
            [0, 0, side],
            A_ub=np.vstack([trial, -trial]),
            b_ub=np.r_[x + e, -x + e],
            bounds=[(None, None), (None, None), (-gp, gp)],
        )
        if not result.success:
            if result.status != 2:
                raise ArithmeticError("LP did not finish")
            return None
        ans.append(result.x[-1])
    return np.degrees(np.arcsin(np.clip(np.asarray(ans) / gp, -1, 1)))


def draw(root):
    f, bg, c = load(root)
    times = time_ms(93, np.arange(17, 26))
    wall = fit_wall(bg)
    gp = wall.ppm * G / 1000
    rows = []
    tracks = []
    probes = []
    tests = 0
    worst = 0.0

    def values(cut):
        image = np.stack([falling(a, cut) for a in f[17:26]])
        t = times - times.mean()
        mat = np.stack([np.ones(len(t)), t, t * t / 2], axis=1)
        c = np.linalg.lstsq(mat, image, rcond=None)[0]
        errors = np.abs(mat @ c - image).max(0)
        return image, c[2], errors

    for cut in [115, 132, 146, 161, 177]:
        trace, dd, err = values(cut)
        tracks.append(dict(cut=cut, xy=trace, acc=dd, max=err))
        for j, sample in enumerate(trace):
            rows.append(
                dict(
                    index=j + 17,
                    ms=times[j],
                    cut=cut,
                    center=sample[0],
                    rear=sample[1],
                    middle=sample[2],
                    tip_side=sample[3],
                    tip_down=sample[4],
                )
            )
        for col in range(4):
            u = trace[:, col]
            for e in (0.10, 0.25, 0.40, 0.50, 0.75, 1.0, 1.5, 2.0, 2.25):
                angle = accel_range(times, u, e, gp)
                lp = check_accel(times, u, e, gp)
                assert (angle is None) == (lp is None)
                if angle is not None:
                    worst = max(worst, np.max(abs(angle - lp)))
                    assert worst < 1.0e-7
                probes.append(
                    dict(
                        cut=cut,
                        method=col,
                        error_px=e,
                        min_deg=None if angle is None else angle[0],
                        max_deg=None if angle is None else angle[1],
                    )
                )
                tests += 1
    return (
        dict(t=times, gp=gp, tracks=tracks, lp=dict(tests=tests, gap=worst)),
        rows,
        probes,
    )


def simulate(times, n=2048):
    """Generate positive and negative controls. No video fitting in this test.

    Radial motion is externally prescribed, so radial energy can be exchanged.
    Only the extra tangential acceleration has a known absolute bound.
    """
    rng = np.random.default_rng(72083)
    down = rng.uniform(-0.08, 0.08, n)
    known = np.r_[np.zeros(n // 2), rng.uniform(0.1, 3.0, n - n // 2)]
    r0 = 0.002365
    amplitude = rng.uniform(-0.000112, 0.000112, n)
    phase = rng.uniform(0.0, 2 * np.pi, n)
    speed = rng.uniform(45.0, 360.0, n)
    friction = rng.uniform(0, 38, n)
    drag = rng.uniform(0.0, 0.15, n)
    omega = rng.uniform(0.0, 24.0, n)
    initial = rng.uniform(-0.11, 0.14, n)
    shift = rng.uniform(-0.4, 0.4, n)

    def radius(t):
        return r0 + amplitude * np.sin(phase + t * speed)

    def force(t, y):
        theta, p = y
        r = radius(t)
        v = p / r**2
        resist = friction * p / r + drag * np.tanh(0.2 * v)
        return np.stack(
            [
                v,
                -r
                * (
                    G * np.sin(theta - down)
                    + resist
                    + known * np.cos(t * omega + shift)
                ),
            ]
        )

    y = np.stack([initial + down, radius(0.0) ** 2 * rng.uniform(0.75, 10.0, n)])
    obs = [y[0]]
    t = 0.0
    for t1 in (times[1:] - times[0]) * 0.001:
        k = round((t1 - t) / 0.000125)
        h = (t1 - t) / k
        for _ in range(k):
            a = force(t, y)
            b = force(t + h / 2, y + h * a / 2)
            c = force(t + h / 2, y + h * b / 2)
            d = force(t + h, y + h * c)
            y = y + h * (a + 2 * b + 2 * c + d) / 6
            t += h
            assert np.max(abs(y[0] - down)) < np.pi / 2
        obs.append(y[0])
    act = np.array(obs)
    err = rng.uniform(0.01, 0.15, n)
    angle = np.degrees(act) + rng.uniform(-1.0, 1.0, act.shape) * err
    base = np.degrees(down) - rng.uniform(0.0, 0.3, n)
    # Test one trajectory at a time in the reference routine.
    values = []
    seen = []
    for i in range(n):
        row = warrant(times, angle[:, i], base[i], err[i])
        values.append(row["force"] if row else 0.0)
        seen.append(row is not None)
    values = np.asarray(values)
    assert np.max(values - known) <= 1.0e-7
    return dict(
        n=n,
        none=n // 2,
        turns=int(sum(seen)),
        passiveTurns=int(sum(seen[: n // 2])),
        upper=int(np.sum(values > 1.0e-8)),
        largestFraction=np.max(values[known > 0] / known[known > 0]),
        false=int(np.sum(values[known == 0] > 1e-8)),
    )


def main(root):
    data, rows, probes = draw(root)
    table("descent", rows)
    table("direction", probes)
    curve = json.loads((APP / "arc.json").read_text())["points"]
    window = [p for p in curve if 65 <= p["i"] <= 86]
    t = np.array([p["ms"] for p in window])
    phi = np.array([p["deg"] for p in window])
    data["simulation"] = simulate(t)
    g = data["gp"]
    u = data["tracks"][2]["xy"][:, 0]
    fit = accel_range(data["t"], u, 0.5, g)
    ranges = []
    for err in (0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2):
        row = warrant(t, phi, fit[0], err)
        if row is None:
            continue
        cost = need(data["t"], u, row["down_min"], g)
        ranges.append(dict(err=err, limit_px=cost, **row))
    table("turn", ranges)
    data.update(ranges=ranges, frame=65, last=86, rlo=2.25, rhi=2.48)
    save("descent", data)
    print(data["lp"], data["simulation"], fit, ranges[4])


if __name__ == "__main__":
    import sys

    main(Path(sys.argv[1]))
