"""A mirrored three-height pass suppresses drift and initial metal charge.

This is an endpoint experiment conditional on an observed passage of a
free sphere. The electrical calculation does not assume gravity can
detach a pinned droplet. Z is measured from the same glass face in both
directions of travel.
"""

from __future__ import annotations
from itertools import product

import numpy as np
from .oil_shell import Jar
from .feedback_report import csvfile


LEVELS = np.array([2.5, 4.5, 6.5])
MID = np.array([-0.5, 1.0, -0.5])
READ = 0.002
GAIN = 0.005
RING = (0.88617418, 0.96281465)


def jar(radius=9.0, thick=2.0, pitch=0.19, flip=False, **kw):
    return Jar(
        thick=thick,
        back=kw.pop("back", thick),
        ends=(radius,),
        mirror=True,
        pitch=pitch,
        reverse=flip,
        **kw,
    )


def arms(frame, levels=LEVELS):
    return np.stack([frame.pose(ball=z).weight()[:2] for z in levels])


def chord(t):
    a, b, c = t
    if not (a < b < c or a > b > c):
        raise ValueError("one monotone pass")
    return np.array([-(c - b) / (c - a), 1.0, -(b - a) / (c - a)])


def analyze(cell):
    f = cell.frame()
    W = arms(f)
    # For perfect mirror geometry both metal coefficients should be
    # identical. Track their numerical difference in the mesh audit.
    Y = -(MID @ W.reshape(3, -1)).reshape(2, -1)
    m = Y[:, -1]
    r = Y @ f.ring()
    disk = Y @ f.ring(0.0, 1.0)
    val = r[0] - r[1]
    weights = np.array([1.0, -1.0]) / val
    shape = weights @ Y[:, : len(f.radii)]
    radius = f.radii
    ring = (radius >= RING[0] - 1.0e-8) & (radius <= RING[1] + 1.0e-8)
    err = np.max(abs(shape[ring] - 1))
    signalLimit = 2 * READ * np.abs(weights).sum()
    gainLimit = GAIN * (
        abs(weights) @ (40 * abs(m) + abs(Y[:, : len(radius)][:, ring]).max(axis=1))
    )
    accepted = radius <= 1.35
    return dict(
        radius=cell.ends[0],
        thickness=cell.thick,
        step=cell.pitch,
        reverse=cell.reverse,
        metal=m.mean(),
        ring0=r[0],
        ring1=r[1],
        k=val,
        alias=m[0] - m[1],
        disk=weights @ disk,
        ringDrift=err,
        first=shape[accepted].min(),
        last=shape[accepted].max(),
        delta=signalLimit,
        mismatch=gainLimit,
        score=signalLimit + gainLimit + err,
    )


def screening():
    result = []
    for thick in (0.5, 1.0, 1.5, 2.0, 3.0):
        for radius in np.arange(1.0, 9.01, 0.25):
            result.append(analyze(jar(radius, thick, pitch=0.31)))
        print(
            "complete",
            thick,
            min(
                (v for v in result if v["thickness"] == thick), key=lambda r: r["score"]
            ),
            flush=True,
        )
    csvfile("orbit-gate-screen", result)
    return result


def vector(frame):
    m = np.zeros(frame.size)
    m[-1] = 1
    base = frame.ring()
    return np.column_stack((m, base, np.r_[base[-2::-1], 0.0], frame.ring(0.0, 1.0)))


def fit(data, t):
    """columns metal and annulus on the bottom glass, in that order."""
    effect = np.einsum("s,sic->ic", chord(t), data)
    v = effect[:, :2]
    norm = np.linalg.norm(v[:, 0])
    if norm < 1e-11:
        raise ArithmeticError("missing metal contrast")
    normal = np.array([-v[1, 0], v[0, 0]]) / norm
    margin = normal @ v[:, 1]
    if abs(margin) < 1e-11:
        raise ArithmeticError("parallel response")
    w = normal / margin
    return w, effect


def geometry():
    out = []
    for pitch in (0.31, 0.24, 0.19, 0.15, 0.12, 0.09, 0.07):
        for flip in (False, True):
            out.append(analyze(jar(pitch=pitch, flip=flip)))
    csvfile("orbit-gate-mesh", out)
    return out


def account(T, rows):
    signal = np.stack([q["signal"][:2] for q in rows])
    return signal[[0, len(T) // 2, -1]], max(q["error"] for q in rows)


def relax(steps=16, pitch=0.19, full=True):
    from .oil_memory import advance, SPEEDS

    cell = jar(pitch=pitch)
    f = cell.frame()
    q = vector(f)
    u = np.linspace(0.0, 1.0, steps + 1)
    states = [f.pose(ball=z) for z in 2.5 + 4 * u]
    modes = [p.modes() for p in states]
    ports = [-p.weight() for p in states]
    raw = np.array([ports[j][:2] @ q for j in (0, steps // 2, -1)])
    weights, _ = fit(raw, [0, 0.5, 1.0])
    out = []
    for a, b in (
        product(range(4), repeat=2)
        if full
        else [(0, 0), (0, 2), (2, 0), (1, 1), (3, 3)]
    ):
        oil, glass = SPEEDS[a], SPEEDS[b]
        for duration in (
            (0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 20.0, 40.0) if full else (2.0, 10.0)
        ):
            sec = u * duration
            trace = advance(modes, ports, sec, q, oil, glass)
            levels, error = account(sec, trace)
            corrected, Y = fit(levels, [0, 0.5, 1.0])
            estimate = weights @ Y
            alternate = corrected @ Y
            # Use 40 pC as a pre-existing charge, 1 pC at the lower face.
            model = Y @ np.array([40.0, 1.0, 0.0, 0.0])
            result = dict(
                steps=steps,
                step=pitch,
                oil=a,
                glass=b,
                duration=duration,
                fake=estimate[0] * 40,
                retained=estimate[1],
                top=estimate[2],
                inferred=weights @ model,
                recovered=corrected @ model,
                b0=corrected[0],
                b1=corrected[1],
                bias=alternate[2],
                resolution=2 * READ * np.abs(corrected).sum(),
                error=error,
                **{f"D{i}{j}": Y[i, j] for i in (0, 1) for j in range(4)},
            )
            out.append(result)
    return out


def time_skew(raw):
    weights, _ = fit(raw, [0, 0.5, 1.0])
    result = []
    for a in np.linspace(0.25, 0.75, 101):
        t = np.array([0, a, 1])
        w, Y = fit(raw, t)
        lead = Y @ np.array([40.0, 1.0, 0.0, 0.0])
        result.append(
            dict(
                fraction=a,
                naive=weights @ lead,
                estimate=w @ lead,
                gain=2 * np.abs(w).sum(),
                top=(w @ Y)[2],
                low=w[0],
                high=w[1],
                det=np.linalg.det(Y[:, :2]),
            )
        )
    csvfile("orbit-gate-chord", result)
    return result


def profile(cell):
    f = cell.frame()
    q = vector(f)
    raw = -(arms(f) @ q)
    w, Y = fit(raw, [0, 0.5, 1.0])
    fields = arms(f)
    r = f.radii
    z = np.tensordot(-MID, fields, axes=(0, 0))
    return raw, dict(array=raw, weights=w, coeff=Y, r=r, radial=w @ z[:, : len(r)])


def variants(raw):
    rows = []
    nominal, _ = fit(raw, [0, 0.5, 1.0])
    for name, cell in [
        ("reference", jar()),
        ("lower_minus_20um", jar(thick=1.98, back=2.0)),
        ("lower_plus_20um", jar(thick=2.02, back=2.0)),
        ("radius_minus_20um", jar(sphere=1.98)),
        ("radius_plus_20um", jar(sphere=2.02)),
        ("oil_2.70", jar(oil=2.70)),
        ("oil_2.82", jar(oil=2.82)),
    ]:
        f = cell.frame()
        basis = vector(f)
        response = -(arms(f) @ basis)
        w, y = fit(response, [0, 0.5, 1.0])
        coef = nominal @ y
        change = w @ y
        rows.append(
            dict(
                name=name,
                metal=coef[0],
                annulus=coef[1],
                opposite=coef[2],
                disk=coef[3],
                found=40 * coef[0] + coef[1],
                recalibrated=40 * change[0] + change[1],
                upper=change[2],
                limit=2 * READ * abs(w).sum(),
            )
        )
    csvfile("orbit-gate-offset", rows)
    return rows


def run():
    from .pulse_report import write
    from .oil_filter import report

    grid = screening()
    mesh = geometry()
    extended = [
        analyze(jar(radius=radius, pitch=0.31))
        for radius in np.arange(9.25, 12.0, 0.25)
    ]
    csvfile("orbit-gate-outer", extended)
    raw, curve = profile(jar())
    skew = time_skew(raw)
    offset = variants(raw)
    leak = relax()
    fine = relax(steps=32, pitch=0.16, full=False)
    csvfile("orbit-gate-relax", leak + fine)
    print("limits", len(leak), max(v["error"] for v in leak), flush=True)
    data = report()
    selected = (
        "radius",
        "thickness",
        "metal",
        "k",
        "ringDrift",
        "delta",
        "mismatch",
        "score",
    )
    grid = [{k: r[k] for k in selected} for r in grid]
    write(
        "orbit-gate",
        dict(
            screen=grid,
            outer=extended,
            mesh=mesh,
            curve=curve,
            read=READ,
            gain=GAIN,
            offset=offset,
            mid=skew[52],
            **data,
        ),
    )
    print("published", len(data["joint"]), flush=True)


if __name__ == "__main__":
    run()
