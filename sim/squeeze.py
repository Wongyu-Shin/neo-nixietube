"""Quasistatic plate coupled to a radial Reynolds squeeze film.

The imposed load is a centered calibration ramp, not a moving contact line.
Approach is terminated before molecular contact. mm, mN, sec, Pa.
"""

import argparse, json
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.linalg import solve
from scipy.interpolate import CubicHermiteSpline
from scipy.optimize import brentq
from .diaphragm import Circular, Film, load, shape
from .diaphragm_study import DATA, store

MU = 1.81e-5


def duct(h, w=0.4, count=4, length=2.0):
    # Resistance in Pa / (mm³/s). Normal no-slip rectangular channels.
    return 12 * MU * length / (h**3 * w * (1 - 0.63 * h / w) * count)


def model(r):
    return Film(
        radius=r["radius"],
        depth=r["thickness"] * 0.001,
        gap=r["gap"] * 0.001,
        tension=r["tension"],
        modulus=r["modulus"] * 1000,
        poisson=r["nu"],
    )


class Flow:
    def __init__(self, c, resistance=0.0, slip=0.0, port=0.0):
        self.c = c
        self.R = resistance
        self.slip = slip
        # q(r) = W(r) dot w' gives cumulative volume flux to radius r.
        # Read the pressure load by transposing the same integral operator.
        # Split the radial quadrature exactly at the bore. Its edge need
        # not fall on a membrane node. Keep zero-weight positions inside.
        if not 0 <= port < c.f.radius:
            raise ValueError("vent outside membrane")
        width = np.clip(c.nodes[1:] - port, 0, c.h)[:, None]
        self.r = (c.nodes[1:, None] - width * (1 - c.s)).ravel()
        self.W = np.stack([c.pressure(r, 1.0) for r in self.r])
        self.d = 12 * MU * (c.weights * width).ravel() / (2 * np.pi * self.r)
        self.area = 2 * np.pi * self.r * (c.weights * width).ravel()
        cells = self.r / c.h
        k = np.minimum(cells.astype(int), c.n - 1)
        self.index = c.index[k]
        self.glue = shape(cells - k, 0)
        self.port = port
        # A central passage through the 1 mm plate is represented by a
        # uniform pressure below the projecting center and a Poiseuille loss.
        self.tube = 8 * MU / (np.pi * port**4) if port else np.inf
        self.land = self.d > 0.0
        self.free = ~c.fixed
        self.K = self.W[:, self.free]
        self.v = c.volume[self.free]
        self.boundary = resistance * np.outer(self.v, self.v)

    def gaps(self, x):
        return self.c.f.gap - (x[self.index] * self.glue).sum(axis=1)

    def resistance(self, x):
        g = self.gaps(x)
        g[~self.land] = 1.0
        if np.min(g) <= 0:
            raise ArithmeticError("penetration")
        # No slip by default. Optional first order slip for sensitivity only.
        return self.d / (g * g * (g + 6 * self.slip))

    def damping(self, values):
        D = self.K.T @ (self.K * values[:, None]) + self.boundary
        if self.port:
            b = values @ self.K + self.R * self.v
            D -= np.outer(b, b) / (values.sum() + self.R + self.tube)
        return D * 0.001

    def advance(self, x, force, dt):
        u = x.copy()
        for i in range(25):
            values = self.resistance(0.5 * (x + u))
            M = self.damping(values) / dt
            state = self.c.state(u, force)
            move = u[self.free] - x[self.free]
            grad = state["gradient"][self.free] + M @ move
            error = float(abs(grad).max())
            if error < 2.0e-7:
                return u, values, error
            tangent = state["hessian"][self.free][:, self.free].toarray()
            v = solve(tangent + M, grad, assume_a="sym")
            u[self.free] -= v
            if np.min(self.gaps(u)[self.land]) <= 0:
                return None
        return None


def throat(c, x, port, details=False):
    """Minimum on the glass including the rim, and exact sub-level areas."""
    curve = CubicHermiteSpline(
        c.nodes, c.f.gap - x[::3], -x[1::3] / c.h, extrapolate=False
    )
    roots = curve.derivative().roots()
    pts = np.r_[port, roots[roots > port], c.f.radius]
    heights = curve(pts)
    k = np.argmin(heights)
    if not details:
        return float(heights[k])

    def area(threshold):
        roots = curve.solve(threshold)
        pts = np.r_[port, roots[roots > port], c.f.radius]
        keep = curve(0.5 * (pts[1:] + pts[:-1])) <= threshold
        return float(np.pi * np.diff(pts**2)[keep].sum())

    return dict(
        rim=float(pts[k]),
        middle_exact=float(curve(0.0) * 1000),
        land12=area(0.0012),
        land2=area(0.002),
    )


def trail(
    c,
    force,
    limit=0.05,
    throttle=1.0,
    ramp=0.02,
    slip=0.0,
    until=0.6,
    cut=0.0006,
    port=0.0,
    frames=False,
):
    """Each midpoint viscosity matrix is coupled to the end-step plate state."""
    film = Flow(c, throttle * duct(c.f.gap), slip, port)
    profile = np.linspace(0, c.f.radius, 181)
    display = []
    x = np.zeros_like(c.volume)
    t = 0.0
    dt = ramp / 40
    times = np.linspace(0, until, 61)[1:].tolist()
    peak = loss = work = defect = 0.0
    samples = []
    exact = {}
    checkpoints = [c.f.gap * 1e3 * 0.5, 10.0, 5.0, 2.0, 1.0]
    events = [None for _ in checkpoints]
    while t < until and len(samples) < 5000:
        if t < ramp - 1e-10:
            dt = min(dt, ramp - t, ramp / 24)
        dt = min(dt, times[0] - t)
        current = min(1.0, (t + dt) / ramp) * force
        first = film.gaps(x)
        result = film.advance(x, current, dt)
        if result is not None:
            u, weights, error = result
            now = film.gaps(u)
            ratio = abs(now[film.land] / first[film.land] - 1.0).max()
        if result is None or ratio > limit * 1.15:
            dt /= 2.0
            if dt < 1e-10:
                raise ArithmeticError(("stall", t))
            continue
        velocity = (u - x) / dt
        flow = film.W @ velocity
        total = c.volume @ velocity
        vent = (weights @ flow + film.R * total) / (weights.sum() + film.R + film.tube)
        flow -= vent
        boundary = film.R * (total - vent)
        pressure = np.cumsum((weights * flow)[::-1])[::-1] + boundary
        peak = max(peak, float(abs(pressure).max()))
        loss += dt * (
            np.sum(weights * flow**2)
            + film.R * (total - vent) ** 2
            + (film.tube * vent**2 if port else 0)
        )
        work += 1000 * (u - x) @ (0.5 * (current + min(1.0, t / ramp) * force))
        defect = max(defect, error)
        first_min = first[film.land].min()
        new_min = now[film.land].min()
        for j, v in enumerate(checkpoints):
            if events[j] is None and new_min <= v * 0.001:
                frac = (first_min - v * 0.001) / (first_min - new_min)
                events[j] = float(1e3 * (t + dt * frac))
        if not exact and first_min < 0.0015 and throat(c, u, port) <= 0.001:
            frac = brentq(lambda s: throat(c, x + s * (u - x), port) - 0.001, 0, 1)
            exact = throat(c, x + frac * (u - x), port, True)
            exact["cross"] = float(1000 * (t + frac * dt))
        t += dt
        if t > times[0] - 1.0e-10:
            t = times.pop(0)
        j = np.argmin(np.where(film.land, now, np.inf))
        center = float(1000 * (c.f.gap - u[0]))
        area = film.area
        under2 = float(area[now <= 0.002].sum())
        inside = float(np.sum((film.r < film.r[j]) * area * now) * 1e3)
        samples.append(
            [
                float(t * 1000),
                float(now[j] * 1000),
                float(film.r[j]),
                float(pressure[0]),
                float(boundary),
                float(loss),
                center,
                under2,
                inside,
                float(vent),
                float(area[now <= 0.0012].sum()),
            ]
        )
        if frames:
            display.append(((c.f.gap - c.evaluate(u, profile)) * 1e3).round(5).tolist())
        x = u
        if now[film.land].min() <= cut:
            break
        dt *= min(1.5, max(0.7, limit / (ratio + 1.0e-30)))
    else:
        if len(samples) >= 5000:
            raise ArithmeticError("step budget")
    o = c.state(x, force, False)
    store = 1000 * (o["linear"] + o["stretch"])
    return dict(
        **exact,
        half=events[0],
        um10=events[1],
        um5=events[2],
        um2=events[3],
        um1=events[4],
        t_ms=t * 1e3,
        thinnest_um=now[j] * 1e3,
        r_min=c.r.ravel()[j],
        peak=peak,
        work=work,
        store=store,
        loss=loss,
        balance=work - store - loss,
        iterations=len(samples),
        defect=defect,
        samples=samples,
        frames=display,
    )


def test(job):
    row, n, option, limit = job
    f = model(row)
    c = Circular(f, n)
    args = {
        "free": dict(throttle=0.0),
        "slow": dict(throttle=10.0),
        "slip": dict(slip=0.000066),
        "normal": dict(),
        "fast": dict(ramp=0.005),
    }
    d = load(row["mass"], row["angle"])
    t = trail(c, c.gravity(d), limit=limit, **args[option])
    return dict(key=row["key"], n=n, option=option, step=limit, **t)


def main(pool):
    selected = [
        v["row"]
        for v in json.loads((DATA / "analysis.json").read_text())["cases"]
        if v["row"]["key"] in ["base", 220, 412, 824]
    ]
    checked = list(
        pool.map(
            test,
            [
                (r, n, version, step)
                for r in selected
                for version in ["normal", "free", "slow", "slip", "fast"]
                for n, step in (
                    [(32, 0.08), (56, 0.05), (88, 0.025)]
                    if version == "normal"
                    else [(56, 0.05)]
                )
            ],
        )
    )
    for v in checked:
        print(
            v["key"],
            v["n"],
            v["option"],
            v["um1"],
            v["um2"],
            v["thinnest_um"],
            v["peak"],
            v["balance"],
            flush=True,
        )
    rows = [
        {k: t for k, t in v.items() if k not in ("samples", "frames")} for v in checked
    ]
    (DATA / "air.json").write_text(json.dumps(rows, separators=(",", ":")) + "\n")
    store("squeeze", rows)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--jobs", type=int, default=3)
    with ProcessPoolExecutor(max_workers=p.parse_args().jobs) as pool:
        main(pool)
