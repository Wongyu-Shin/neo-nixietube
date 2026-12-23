"""Unsteady rotation in a finite, completely filled cylinder.

The linear azimuthal PDE is solved by Fourier–Bessel expansion. Each mode
is advanced exactly under a first order shaft response and a sampled
piecewise constant command. Does not include secondary circulation.
Lengths mm, time s. Results terminate on the first guard failure.
"""

from __future__ import annotations

from bisect import bisect_right
import json
from .distribution import WEB
from math import hypot, pi, atan2, sin, cos, radians, exp
import numpy as np
from scipy.special import j1, jv, jn_zeros
from .orbit import (
    material,
    G,
    L,
    R,
    GUARD,
    SAMPLE,
    Policy,
    target,
    scenario,
    capture_tests,
    characterize,
)
from .pulse_report import write
from .feedback_report import csvfile


def propagator(rate, tau, dt):
    """Time step for a mode driven by d(shaft speed)/dt."""
    drive = exp(-dt / tau)
    free = np.exp(-dt * rate)
    diff = tau * rate - 1
    gain = np.divide(
        drive - free,
        diff,
        out=np.full_like(rate, drive * dt / tau, dtype=float),
        where=np.abs(diff) > 1e-8,
    )
    return drive, free, gain


class Drum:
    def __init__(self, nu, dt, lag=0.08, nr=16, nz=12):
        if min(nu, lag, dt, nr, nz) <= 0:
            raise ValueError("spin parameters")
        self.zeros = jn_zeros(1, nr)
        self.c = 2 / (self.zeros * jv(2, self.zeros))
        k = np.arange(nz)
        self.kz = (2 * k + 1) * pi / L
        self.b = 4 * (-1.0) ** k / ((2 * k + 1) * pi)
        self.rate = nu * ((self.zeros[:, None] / R) ** 2 + self.kz[None, :] ** 2)
        self.dt = dt
        self.lag = lag
        self.w = 0.0
        self.m = np.zeros_like(self.rate)
        self.drive, self.free, self.gain = propagator(self.rate, lag, dt)

    def advance(self, cmd):
        delta = cmd - self.w
        self.w = cmd - delta * self.drive
        self.m = self.free * self.m + self.gain * delta

    def read(self, r, z, cmd):
        """Local angular speed and its Eulerian time derivative."""
        u = r / R
        radial = self.c * (
            j1(self.zeros * u) / u if abs(u) > 1.0e-8 else self.zeros * 0.5
        )
        support = radial[:, None] * (self.b * np.cos(self.kz * z))[None, :]
        dw = (cmd - self.w) / self.lag
        return self.w - (support * self.m).sum(), dw - (
            support * (dw - self.rate * self.m)
        ).sum()

    def step(self, t, r, z):
        """Fluid response to a unit speed step applied directly to the shell."""
        u = r / R
        radial = self.c * (
            j1(self.zeros * u) / u if abs(u) > 1.0e-8 else self.zeros * 0.5
        )
        return 1.0 - radial @ np.exp(-self.rate * t) @ (self.b * np.cos(self.kz * z))


def wall_drag(a, dist, perpendicular):
    """Excess resistance in units of Stokes drag, isolated plane, cubic Faxén."""
    s = a / dist
    k = 1 - 9 * s / 8 + 0.5 * s**3 if perpendicular else 1 - 9 * s / 16 + 0.125 * s**3
    return 1 / k - 1


def factors(a, r, z, model):
    """Compare no wall, end faces only, and a local six-plane proxy.

    The side planes touch the cylinder on the radial diameter and on
    the diameter perpendicular to it. Excess resistances are summed,
    not an exact finite-cylinder solution or a bound.
    """
    if model == 0:
        return 1.0, 1.0, 1.0
    if model not in (1, 2):
        raise ValueError("wall model")
    e0, e1 = [
        sum(wall_drag(a, L * 0.5 + dz, k) for dz in (z, -z)) for k in (False, True)
    ]
    if model == 1:
        return 1 / (1 + e0), 1 / (1 + e0), 1 / (1 + e1)
    radial, special = [
        sum(wall_drag(a, R + dr, k) for dr in (r, -r)) for k in (False, True)
    ]
    tang, norm = [2 * wall_drag(a, R, k) for k in (False, True)]
    return (
        1 / (1 + e0 + special + tang),
        1 / (1 + e0 + radial + norm),
        1 / (1 + e1 + radial + tang),
    )


def lookup(table):
    """Quasi-steady no-slip / zero-traction central-plane mobilities."""
    rows = table["profile"]
    axis = [v["r"] for v in rows]

    def sample(r, z):
        if abs(z) > 1.0e-7 or r > axis[-1] + 1.0e-7:
            raise ValueError("outside precomputed plane")
        i = min(len(axis) - 1, bisect_right(axis, r))
        t = (r - axis[i - 1]) / (axis[i] - axis[i - 1])
        return tuple(
            rows[i - 1][k] * (1 - t) + rows[i][k] * t
            for k in ("radial", "tangent", "axial")
        )

    return sample


def simulate(
    kind="metal",
    d=2.0,
    temp=20.0,
    clean=0.0,
    theta=0.0,
    *,
    nr=16,
    nz=12,
    dt=0.01,
    tau=0.08,
    wall=0,
    tune=False,
    x0=0.0,
    y0=2.0,
    z0=0.0,
    delay=1,
    scale=1.0,
    horizon=60.0,
    profile=None,
    law=Policy(8, 6, 1.05),
):
    """Physical coordinates (lab), no change of sign of buoyant Y except in the control."""
    if (
        abs(round(SAMPLE / dt) * dt - SAMPLE) > 1.0e-11
        or delay < 0
        or not 0 < dt <= SAMPLE
    ):
        raise ValueError("step")
    m = material(kind, d, temp, clean)
    u = m["u"]
    a = d / 2
    sign = 1 if u > 0 else -1
    if profile:
        if theta or z0 or clean or wall or temp != 20 or abs(profile["d"] - d) > 1e-7:
            raise ValueError("profile")
        resist = lookup(profile)
        wall = 3
    else:

        def resist(r, z):
            return factors(a, r, z, wall)

    feed = abs(u) * scale * (resist(0.0, 0.0)[0] if tune else 1.0)
    drop = Drum(m["nu"], dt * 0.5, tau, nr, nz)
    track = []
    history = [(x0, y0)] * delay
    cap = law.slew * pi / 30 * SAMPLE
    n = round(horizon / dt)
    x, y, z = x0, y0, z0
    ct, st = cos(radians(theta)), sin(radians(theta))
    cmd = 0.0
    fail = horizon + 1
    err = []
    turns = 0.0
    minSide = minEnd = 1e9
    peak = 0.0
    angular = 0.0
    for i in range(n + 1):
        t = i * dt
        r = hypot(x, y)
        minSide = min(minSide, R - r - a)
        minEnd = min(minEnd, L * 0.5 - abs(z) - a)
        if min(minSide, minEnd) <= GUARD:
            fail = t
            break
        if i % round(SAMPLE / dt) == 0:
            history.append((x, y))
            xx, yy = history.pop(0)
            want = sign * float(target(law, xx, sign * yy, feed))
            cmd += min(cap, max(-cap, want - cmd))
            local, _ = drop.read(r, z, cmd)
            track.append((t, x, y, z, local, drop.w, cmd))
        if i == n:
            break
        drop.advance(cmd)
        w, wp = drop.read(r, z, cmd)
        peak = max(peak, abs(w))
        angular = max(angular, abs(w - drop.w))

        def velocity(x, y, z):
            r = hypot(x, y)
            radial, tangent, axial = resist(r, z)
            # Spherical tracer in local, uniaxial swirling flow.
            gx = u * (x * w * w + y * wp) / G
            gy = u * ((y * w * w - x * wp) / G - ct)
            change = (
                (radial - tangent) * (x * gx + y * gy) / (r * r) if r > 1.0e-8 else 0.0
            )
            return (
                -w * y + tangent * gx + change * x,
                w * x + tangent * gy + change * y,
                -axial * u * st,
            )

        dx, dy, dz = velocity(x, y, z)
        dx, dy, dz = velocity(x + 0.5 * dt * dx, y + 0.5 * dt * dy, z + 0.5 * dt * dz)
        hx, hy = x - law.x, y
        x += dt * dx
        y += dt * dy
        z += dt * dz
        drop.advance(cmd)
        if (i + 1) * dt > horizon * 0.5:
            turns += (
                sign
                * atan2(hx * y - hy * (x - law.x), hx * (x - law.x) + hy * y)
                / (2.0 * pi)
            )
            err.append(hypot(x - law.x, y) - law.radius)
    rms = float(np.sqrt(np.mean(np.square(err)))) if fail > horizon else None
    band = float(np.mean(np.abs(err) <= 2)) if fail > horizon else None
    return dict(
        kind=kind,
        d=d,
        temp=temp,
        clean=clean,
        theta=theta,
        tau=tau,
        wall=wall,
        tune=tune,
        dt=dt,
        nr=nr,
        nz=nz,
        u=u,
        feed=feed,
        local=peak,
        slip=angular,
        side=minSide,
        end=minEnd,
        limit=fail,
        rms=rms,
        band=band,
        turns=turns if fail > horizon else None,
        ok=bool(fail > horizon and band >= 0.9 and turns >= 2.0),
    ), np.array(track)


def diffusion():
    # Unit step in shell speed applied directly. Separate motor lag from shear diffusion.
    series = []
    m = material()
    x = Drum(m["nu"], 0.005, nr=50, nz=40)
    for t in [2.0, 5.0, 10.0, 20.0, 30.0, 40.0, 50.0, 60.0, 80.0, 100.0, 150.0, 200.0]:
        for r in [0.0, 4.0, 8.0, 12.0, 14.0, 16.0, 20.0, 22.0, 24.0]:
            for z in [0.0, 4.0, 8.0, 12.0, 13.0]:
                series.append(dict(ms=t, r=r, z=z, fraction=x.step(t / 1000.0, r, z)))
    csvfile("orbit-spin", series)
    return series


def flow():
    fields = json.loads((WEB / "orbit-wall.json").read_text())["profiles"]
    summary = []
    traces = []
    for p in fields:
        metal = p["name"] == "metal"
        for tune in (False, True):
            desc, trace = simulate(
                "metal" if metal else "air",
                p["d"],
                y0=2.0 if metal else -2.0,
                dt=0.01,
                profile=p,
                tune=tune,
            )
            key = p["name"] + ("-measured" if tune else "-raw")
            if key == "metal-measured":
                times = np.arange(147) * 0.05 + 7.5
                write(
                    "orbit-cycle",
                    np.stack(
                        [np.interp(times, trace[:, 0], trace[:, i]) for i in (1, 2)],
                        axis=1,
                    ),
                )
            for t, x, y, z, w, shaft, cmd in trace:
                traces.append(
                    dict(model=key, t=t, x=x, y=y, z=z, omega=w, shaft=shaft, cmd=cmd)
                )
            summary.append(dict(label=key, **desc))
    ref = []
    sensitivity = []
    for kind, d in (("metal", 2.0), ("air", 4.0)):
        y0 = 2 if kind == "metal" else -2
        for wall, tune in ((0, False), (1, False), (1, True), (2, False), (2, True)):
            desc, trace = simulate(kind, d, wall=wall, tune=tune, y0=y0)
            summary.append(
                dict(label=kind + "-" + str(wall) + "-" + str(int(tune)), **desc)
            )
        if kind == "metal":
            paths = []
            for nr, nz, dt in [
                (8, 8, 0.01),
                (16, 12, 0.01),
                (32, 24, 0.01),
                (32, 24, 0.005),
                (40, 32, 0.0025),
            ]:
                v, path = simulate(kind, d, nr=nr, nz=nz, dt=dt, y0=y0)
                paths.append(path[:, 1:3])
                ref.append(v)
            for i, row in enumerate(ref):
                delta = np.linalg.norm(paths[i] - paths[-1], axis=1)
                row["maximum"] = float(delta.max())
                row["final"] = float(delta[-1])
            for temp in (15.0, 18.0, 20.0, 22.0, 24.0, 25.0, 26.0, 27.0, 30.0):
                for theta in (0.0, 0.5, 1.0, 1.5):
                    for wall, tune in [(0, False), (2, True)]:
                        v, _ = simulate(
                            kind,
                            d,
                            temp,
                            theta=theta,
                            wall=wall,
                            tune=tune,
                            y0=y0,
                            dt=0.02,
                        )
                        sensitivity.append(v)
    csvfile("orbit-spin-audit", ref)
    csvfile("orbit-temperature", sensitivity)
    csvfile("orbit-spin-traces", traces)
    csvfile("orbit-spin-summary", summary)
    return summary, ref, sensitivity


def problems():
    q = capture_tests()
    q["y0"] += 2
    p = Policy(8.0, 6.0, 1.05)
    rows = []
    log = []
    # Independent of in-plane dynamics under the constant slip model.
    last_z = -q["speed"] * np.sin(np.deg2rad(q["tilt"])) * 60
    axial = np.abs(last_z) >= 9
    for dt in (0.02, 0.01, 0.005):
        s = scenario(p, **q, dt=dt)
        if dt == 0.02:
            base = s
            for i in range(len(last_z)):
                ok = s["limit"][i] > 60
                log.append(
                    dict(
                        id=i,
                        **{k: v[i] for k, v in q.items()},
                        axial=int(axial[i]),
                        limit=None if ok else s["limit"][i],
                        passes=int(s["ok"][i]),
                        rms=s["rms"][i] if ok else None,
                        turns=s["turns"][i] if ok else None,
                        minGap=min(s["wall"][i], s["end"][i]) if ok else None,
                    )
                )
        safe = (s["limit"] > 60) & (base["limit"] > 60)
        first = s["limit"] <= 60
        rows.append(
            dict(
                dt=dt,
                **characterize(s, 1),
                axial=int(axial.sum()),
                early=int((s["limit"] < 15).sum()),
                overlap=int((axial & (s["limit"] < 15)).sum()),
                other=int((first & ~axial).sum()),
                flips=int((s["ok"] ^ base["ok"]).sum()),
                delta=float(abs(s["rms"] - base["rms"])[safe].max()),
            )
        )
    csvfile("orbit-sobol", log)
    csvfile("orbit-refine", rows)
    tolerances = []
    for tilt, limit in ((1.0, 11.0), (0.5, 11.0), (0.5, 10.0), (0.5, 9.5)):
        keep = (np.abs(q["tilt"]) <= tilt) & (q["speed"] <= limit)
        for x0 in (-3.0, -2.0, -1.0):
            sel = keep & (q["x0"] >= x0)
            tolerances.append(
                dict(
                    tilt=tilt,
                    speed=limit,
                    x=x0,
                    n=int(sel.sum()),
                    passed=int((sel & base["ok"]).sum()),
                )
            )
    csvfile("orbit-subsets", tolerances)
    return rows, tolerances


def run():
    modes = diffusion()
    scores, ref, thermal = flow()
    checks, subsets = problems()
    write(
        "orbit-flow",
        dict(
            spin=modes,
            scores=scores,
            ref=ref,
            thermal=thermal,
            checks=checks,
            subsets=subsets,
        ),
    )
    print(ref[0], checks[-1])


if __name__ == "__main__":
    run()
