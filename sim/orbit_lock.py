"""Three-axis rehearsal of a rotating display with one or two flexing films.

The instantaneous low-Reynolds-number response is precomputed separately
from the feedback loop. Angles in degrees, lengths mm. The test is ended on
leaving the tabulated domain. Not a long-duration containment calculation.
"""

from __future__ import annotations
import csv
from itertools import product
from math import pi
import numpy as np
from .orbit import material, G, SAMPLE, Policy, target
from .orbit_lid import membrane
from .distribution import PUBLIC
from .feedback_report import csvfile
from .pulse_report import write


def field_rows(res=9):
    with (PUBLIC / f"metal-orbit-current-{res}.csv").open() as f:
        return [
            {k: float(v) for k, v in row.items() if k != "free"}
            for row in csv.DictReader(f)
        ]


class Current:
    def __init__(self, res=9):
        self.rows = field_rows(res)
        self.rs = np.unique([v["r"] for v in self.rows])
        self.zs = np.unique([v["z"] for v in self.rows])
        assert np.all(np.abs(self.zs + self.zs[::-1]) < 1e-9)
        table = {(q["r"], q["z"]): q for q in self.rows}

        def pair(r, z):
            # Axisymmetric rigid motion plus x,y harmonics of normal motion
            # at back and front. Average mirror copies of the resistance.
            a, b = table[r, z], table[r, -z]
            trans = [(a[k] + b[k]) / 2 for k in ("rx", "ry", "rz")]
            if not r:
                trans[0] = trans[1] = 0.5 * (trans[0] + trans[1])
            off = (a["xz"] + a["zx"] - b["xz"] - b["zx"]) * 0.25 if r else 0.0

            def mode(v, sign):
                x, y, h = v["radial"], v["tangent"], sign * v["depth"]
                return (x, y, h) if r else ((x + y) / 2, (x + y) / 2, 0.0)

            return trans + [off, *mode(a, 1.0), *mode(b, -1.0)]

        self.table = np.array([[pair(r, z) for z in self.zs] for r in self.rs])
        self.feed = material()["u"] * self(0.0, 0.0)[0]

    def __call__(self, r, z):
        r = np.clip(r, 0, self.rs[-1])
        z = np.clip(z, self.zs[0], self.zs[-1])

        def find(axis, q):
            i = np.maximum(np.searchsorted(axis, q), 1)
            return i, (q - axis[i - 1]) / (axis[i] - axis[i - 1])

        i, t = find(self.rs, r)
        j, v = find(self.zs, z)
        tab = self.table
        x = (1 - t) * tab[i - 1, j - 1].T + t * tab[i, j - 1].T
        y = (1 - t) * tab[i - 1, j].T + t * tab[i, j].T
        return (1 - v) * x + v * y


def play(
    current,
    conditions,
    horizon=300,
    dt=0.025,
    save=0,
    *,
    speed=None,
    amp=None,
    adaptive=False,
):
    if dt <= 0 or abs(round(SAMPLE / dt) * dt - SAMPLE) > 1e-9:
        raise ValueError("controller rate")
    # The driving amplitudes are motion normal to each undeformed end wall,
    # in mm per radian. The two end walls point in opposite directions.
    tilt, depth, back, front, scale, tau, x0 = np.array(conditions, dtype=float).T
    if np.any(tau <= 0):
        raise ValueError("time constant")
    u = material()["u"] if speed is None else np.asarray(speed)
    feed = current.feed if speed is None else u * current(0.0, 0.0)[0]
    if amp is None:
        amp = membrane(temp=20.0)["B"]
    st = np.sin(np.deg2rad(tilt))
    ct = np.cos(np.deg2rad(tilt))
    wback = back * amp * ct
    wfront = front * amp * ct
    p = Policy(8.0, 6.0, 1.05)
    if adaptive:
        aim = np.clip(feed * scale / 0.90, 6.0, 12.0)
        p = Policy(aim, np.minimum(6.0, np.minimum(aim - 1.0, 17.0 - aim)), 1.05)
    memory = np.zeros_like(tilt)
    x = x0.copy()
    y = memory + 2.0
    z = depth.copy()
    peak = abs(z)
    turns = 0.0 * z
    errors = 0.0 * z
    within = 0.0 * z
    control = 0.0 * z
    w = 0.0 * z
    frames = [(x, y)]
    end = np.full_like(tilt, horizon + 1.0)
    reason = np.zeros_like(tilt)
    count = 0
    saved = []
    factor = np.exp(-dt / tau)

    def velocity(X, Y, Z, mid, dw):
        radius = np.hypot(X, Y)
        c = np.divide(X, radius, out=np.ones_like(X), where=radius > 0)
        s = np.divide(Y, radius, out=np.zeros_like(Y), where=radius > 0)
        rr, tt, zz, rz, bx, by, bz, fx, fy, fz = current(radius, Z)
        fr = u * (-s * ct + mid**2 * radius / G)
        ft = u * (-c * ct - dw * radius / G)
        fz0 = -u * st
        vr = rr * fr + rz * fz0 + c * mid * (bx * wback + fx * wfront)
        vt = tt * ft + radius * mid - s * mid * (by * wback + fy * wfront)
        vz = rz * fr + zz * fz0 + c * mid * (bz * wback + fz * wfront)
        return c * vr - s * vt, s * vr + c * vt, vz

    tick = round(SAMPLE / dt)
    n = round(horizon / dt)
    for i in range(n + 1):
        t = i * dt
        if save and i % round(save / dt) == 0:
            saved.append(np.stack((t + memory, x, y, z, w), axis=1))
        if i == n:
            break
        if i % tick == 0:
            X, Y = frames.pop(0)
            frames.append((x, y))
            desired = target(p, X, Y, feed * scale)
            ramp = p.slew * pi / 30 * SAMPLE
            control += np.clip(desired - control, -ramp, ramp)
        mid = control + (w - control) * np.sqrt(factor)
        dw = (control - mid) / tau
        k = velocity(x, y, z, mid, dw)
        dx, dy, dz = velocity(
            x + 0.5 * dt * k[0], y + 0.5 * dt * k[1], z + 0.5 * dt * k[2], mid, dw
        )
        xp, yp = x - p.x, y
        active = end > horizon
        x = x + dt * dx * active
        y = y + dt * dy * active
        z = z + dt * dz * active
        w = control + (w - control) * factor
        peak = np.maximum(peak, abs(z))
        fail = (np.hypot(x, y) >= 18.0) | (abs(z) >= current.zs[-1])
        end = np.where(fail & active, (i + 1) * dt, end)
        reason = np.where(
            fail & active, np.where(abs(z) >= current.zs[-1], 1, 2), reason
        )
        if (i + 1) * dt > horizon * 0.5:
            err = np.hypot(x - p.x, y) - p.radius
            errors += err**2
            count += 1
            turns += np.arctan2(xp * y - yp * (x - p.x), xp * (x - p.x) + yp * y) / (
                2.0 * pi
            )
            within += abs(err) <= 2.0
    ok = (end > horizon) & (turns >= horizon / 30) & (within >= 0.9 * count)
    logs = []
    for i, (angle, d, b, f, g, lag, start) in enumerate(conditions):
        good = bool(end[i] > horizon)
        logs.append(
            dict(
                tilt=angle,
                z0=d,
                rear=b,
                front=f,
                scale=g,
                lag=lag,
                x0=start,
                duration=horizon,
                dt=dt,
                limit=end[i],
                status=int(reason[i]),
                peak=peak[i],
                z=z[i] if good else None,
                rms=np.sqrt(errors[i] / count) if good else None,
                turns=turns[i] if good else None,
                ok=bool(ok[i]),
            )
        )
    return logs, np.asarray(saved)


MODES = [
    (0.0, 0.0),
    (1.0, 0.0),
    (0.0, 1.0),
    (1.0, 1.0),
    (0.8, 1.2),
    (1.2, 0.8),
    (0.5, 0.5),
    (1.4, 1.4),
    (1.0, 0.5),
    (0.5, 1.0),
]
TILTS = [-1.0, -0.8, -0.5, -0.35, -0.2, 0.0, 0.2, 0.35, 0.5, 0.8, 1.0]


def sensitivity(cur):
    conditions = [
        (t, z, b, f, g, lag, x)
        for (b, f), t, z, g, lag, x in product(
            MODES, TILTS, (-4.0, 0.0, 4.0), (0.94, 1.0, 1.06), (0.08, 0.20), (-1.0, 1.0)
        )
    ]
    logs, _ = play(cur, conditions)
    csvfile("orbit-capture", logs)
    result = []
    for b, f in MODES:
        sub = [s for s in logs if s["rear"] == b and s["front"] == f]
        small = [s for s in sub if abs(s["tilt"]) <= 0.5]
        valid = [s for s in small if s["ok"]]
        result.append(
            dict(
                rear=b,
                front=f,
                n=len(sub),
                ok=sum(s["ok"] for s in sub),
                radial=sum(s["status"] == 2 for s in sub),
                axial=sum(s["status"] == 1 for s in sub),
                inside=len(small),
                kept=len(valid),
                delta=max(abs(s["z"]) for s in valid) if valid else None,
                error=max(s["rms"] for s in valid) if valid else None,
                byTilt=[sum(s["ok"] for s in sub if s["tilt"] == t) for t in TILTS],
            )
        )
    print(
        "capture",
        [(s["rear"], s["front"], s["ok"], s["kept"]) for s in result],
        flush=True,
    )
    return result


def paths(cur):
    cases = [
        (t, z, b, f, 1.0, 0.12, 0.0)
        for (b, f), t, z in product(MODES, TILTS, (-4.0, 0.0, 4.0))
    ]
    logs, paths = play(cur, cases, save=2.0)
    traces = []
    out = []
    for i, r in enumerate(logs):
        sampled = paths[:, i][paths[:, i, 0] < r["limit"] - 1e-8]
        for t, x, y, z, w in sampled:
            traces.append(
                dict(
                    id=i,
                    tilt=r["tilt"],
                    z0=r["z0"],
                    rear=r["rear"],
                    front=r["front"],
                    t=t,
                    x=x,
                    y=y,
                    z=z,
                    omega=w,
                )
            )
        out.append(dict(**r, depth=sampled[::5, 3]))
    csvfile("orbit-capture-paths", traces)
    csvfile("orbit-capture-summary", logs)
    return out


def validate(cur):
    coarse = Current(7)
    cases = [
        (t, z, b, f, 1.0, 0.12, 0.0)
        for (b, f), (t, z) in product(
            [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (1.2, 0.8)],
            [(0.0, 0.0), (0.0, 4.0), (0.5, 0.0), (-0.5, 0.0), (0.8, 4.0)],
        )
    ]
    check = []
    for field, grid, step in [
        (coarse, 7, 0.025),
        (cur, 9, 0.05),
        (cur, 9, 0.025),
        (cur, 9, 0.0125),
    ]:
        summary, curves = play(field, cases, dt=step, save=60.0)
        for i, row in enumerate(summary):
            check.append(
                dict(
                    res=grid, **row, at60=curves[1, i, 3] if row["limit"] > 60 else None
                )
            )
    csvfile("orbit-capture-audit", check)
    cross = []
    reference = field_rows("audit")
    for high in reference:
        a, b = high["r"], high["z"]
        for dim, f in [(7, coarse), (9, cur)]:
            row = f(a, b)
            cross.append(
                dict(
                    r=a,
                    z=b,
                    res=dim,
                    deltaZ=abs(row[6] - high["depth"]),
                    deltaX=abs(row[4] - high["radial"]),
                    deltaXX=abs(row[0] - high["rx"]),
                )
            )
    csvfile("orbit-current-compare", cross)
    return check, dict(
        maxZ=max(q["deltaZ"] for q in cross if q["res"] == 9),
        maxX=max(q["deltaX"] for q in cross if q["res"] == 9),
        maxXX=max(q["deltaXX"] for q in cross if q["res"] == 9),
        wall=max(q["wall"] for q in cur.rows),
        drive=max(q["wallDrive"] for q in cur.rows),
        rms=max(q["rmsDrive"] for q in cur.rows),
    )


def run():
    cur = Current()
    print("Feed", cur.feed, flush=True)
    _, track = play(cur, [(0.0, 4.0, 1.0, 1.0, 1.0, 0.12, 0.0)], save=0.1)
    write("orbit-pair-track", np.round(track[:, 0, 1:4], 5))
    lines = paths(cur)
    capture = sensitivity(cur)
    checked, convergence = validate(cur)
    slices = [
        dict(
            r=q["r"],
            z=q["z"],
            rear=q["depth"],
            both=cur(q["r"], q["z"])[6] + cur(q["r"], q["z"])[9],
        )
        for q in cur.rows
    ]
    write(
        "orbit-lock",
        dict(
            tilts=TILTS,
            modes=MODES,
            paths=lines,
            results=capture,
            checks=checked,
            comparison=convergence,
            slices=slices,
        ),
    )
    print(convergence)


if __name__ == "__main__":
    run()
