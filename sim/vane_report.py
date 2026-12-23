"""Shutter check for a separated liquid metal and glass interface.

No values in this report are measurements. The 8 h shape refers to the
opposite wall only. A one-pC annulus on the observed wall is a separate
unit test source. Tolerances are stress inputs, without probabilities.
"""

from __future__ import annotations
from dataclasses import replace
import numpy as np
from scipy.linalg import eigh
from scipy.stats import qmc

from .oil_shutter import electrode, Glass, score, window, bias, view, combined
from .oil_shell import tau
from .pulse_report import write
from .feedback_report import csvfile

REF = electrode(pitch=0.135)
LEVELS = (
    0.0,
    0.1,
    1.0,
    5.0,
    10.0,
    30.0,
    60.0,
    180.0,
    600.0,
    1800.0,
    3600.0,
    10800.0,
    28800.0,
    86400.0,
)
GATE = 0.50


def beam(t=0.1, span=30.5, w=1.0, E=193000.0, rho=8030.0):
    """Simple support across two rails. Units N, mm, MPa, kg/m³."""
    if min(t, span, w, E, rho) <= 0:
        raise ValueError("beam dimensions")
    EI = E * w * t**3 / 12.0
    weight = rho * 1.0e-9 * 9.80665 * t * w
    return dict(sag=5 * weight * span**4 / (384 * EI), perNewton=span**3 / (48 * EI))


def grip():
    # Reciprocity: deflection at midspan from a symmetric partial load
    # equals its work on a unit central point load displacement field.
    b, t, L, width = 8.0, 0.10, 33.70, 32.80
    EI = 193000 * b * t**3 / 12.0
    load = 1410 * 1.0e-9 * b * width * 6.95 * 9.80665

    def area(x):
        return x * x * (1.5 * L * L - x * x)

    compliance = 2 * (area(L * 0.5) - area((L - width) * 0.5)) / (48 * EI * width)
    return dict(
        tray=beam(span=L),
        load=load,
        distributed=load * compliance,
        middle=load * beam(span=L, w=b)["perNewton"],
    )


def grid():
    rows = [
        score(electrode(a, o, b, pitch=0.32))
        for o in (8.0, 8.5, 9.0, 9.5)
        for a in np.arange(2.6, 3.61, 0.1)
        for b in np.arange(0.70, 1.11, 0.05)
    ]
    csvfile("orbit-shutter-screen", rows)
    best = min(rows, key=lambda d: d["total"])
    near = [
        score(electrode(a, best["last"], round(best["width"], 3), pitch=0.155))
        for a in np.round(
            np.arange(best["first"] - 0.05, best["first"] + 0.051, 0.01), 2
        )
    ]
    csvfile("vane-fine", near)
    return dict(
        count=len(rows),
        best=best,
        near=near,
        regions=[
            min((d for d in rows if d["last"] == x), key=lambda d: d["total"])
            for x in (8.0, 8.5, 9.0, 9.5)
        ],
        simple=[
            score(electrode(a, b, 0.0, pitch=REF.pitch))
            for a, b in ((2.0, 7.0), (3.08, 8.60))
        ],
    )


def alias(g, s, m, k):
    ring = g.basis()[:, 1]
    fake = s[1] @ ring
    n, kd = g.n, g.k
    q = np.zeros(n + kd)
    q[:n] = ring
    d = np.r_[np.zeros(n), fake]
    # Verify the result by solving the unreduced interface equations.
    base = g.G.copy()
    base[:n, :n] += g.oil()
    for goal in (q, d):
        if np.any(~np.isfinite(goal)):
            raise ArithmeticError("source")
    variants = []
    for gap in (0.26, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0):
        air, S = window(g, gap)
        C = base.copy()
        C[n:, n:] += air
        sol = np.linalg.solve(C, np.stack([q, d], axis=1))
        v = m @ S[:-1] @ sol[n:]
        variants.append(
            dict(
                gap=gap,
                inner=k @ v[:, 0],
                outer=k @ v[:, 1],
                leadR=v[0, 0],
                leadQ=v[1, 0],
                residual=max(abs(v[:, 0] - v[:, 1])),
                dry=max(abs(sol[n:, 0] - sol[n:, 1])),
                metal=sol[n - 1, 0] - sol[n - 1, 1],
            )
        )
    _, dry, _, _ = view(s, window(g))
    r = np.array(g.r[:-1])
    detail = [
        dict(r=x, q=value, cumulative=total, gain=y)
        for x, value, total, y in zip(r, fake, fake.cumsum(), k @ m @ dry)
    ]
    csvfile("vane-alias", detail)
    csvfile("vane-gap", variants)
    return dict(
        total=fake.sum(),
        minimum=min(fake),
        gain=max(abs(k @ m @ dry)),
        radial=detail,
        readings=variants,
    )


def stability(g, k, m):
    q = g.basis()
    T = window(g)
    cases = []
    for t, z in [(t, 0.0) for t in LEVELS] + [
        (-1.0, z) for z in (4.5, 5.5, 6.0, 6.5, 6.8, 6.9)
    ]:
        s = g.section(seconds=t, ball=z or None)
        v = m @ view(s, T)[0]
        A = v @ q
        # Same annulus at the other end, integrated on its own mesh.
        top = replace(g.f, radii=g.cell.axes()[2]).ring()
        upper = np.r_[top[:-1][::-1], 0.0]
        cases.append(
            dict(
                seconds=t,
                ball=z,
                mR=A[0, 0],
                mQ=A[1, 0],
                rR=A[0, 1],
                rQ=A[1, 1],
                metal40=40 * k @ A[:, 0],
                rim=k @ A[:, 1],
                disk=k @ A[:, 2],
                center=k @ A[:, 3],
                outer=k @ A[:, 4],
                upper=k @ v @ upper,
            )
        )
    csvfile("vane-pose", cases)
    return cases


def edge(g, s, m):
    q = g.basis()[:, :2]
    rows = []
    for refine in (1, 2, 3):
        for guard in (1.0, 2.0, 3.0, 4.0):
            v, _, op, _ = view(s, window(g, overhang=guard, refine=refine))
            _, _, sh, _ = view(s, window(g, overhang=guard, refine=refine, closed=True))
            A = m @ v @ q
            k = np.linalg.inv(A)[1]
            load = abs(q) @ [40.0, 1.0]
            rows.append(
                dict(
                    refine=refine,
                    guard=guard,
                    openBound=sum(abs(k)) * (op @ load),
                    closedBound=sum(abs(k)) * (sh @ load),
                    total=sum(abs(k)) * ((op + sh) @ load),
                    mR=A[0, 0],
                    mQ=A[1, 0],
                    rR=A[0, 1],
                    rQ=A[1, 1],
                )
            )
    csvfile("vane-slot", rows)
    return rows


def evolve(g, coat, oil_time, glass_time):
    """q(t)=C U exp(−Λt) Uᵀ q(0). No conduction across dry air.

    The lower glass/air interface stores free charge. For this model only
    the grounded top and sides provide a conduction path to the exterior.
    """
    n = g.n
    body = np.zeros_like(g.G)
    body[:n, :n] = g.oil()
    C = g.G + body
    C[n:, n:] += coat[0]
    G = g.G / glass_time + body / oil_time
    rate, U = eigh(G, C, driver="gvd")
    if rate.min() < -1.0e-8:
        raise ArithmeticError("passivity")
    D = C @ U

    def step(q, seconds):
        if seconds < 0:
            raise ValueError("nonnegative time")
        return q + D @ (np.expm1(-seconds * np.maximum(rate, 0.0))[:, None] * (U.T @ q))

    return step


def leakage(g, s, m, k):
    # Electrodes are isolated by an air gap. Closed readout below
    # a full shutter has zero response to internal charges in this model.
    n = g.n
    closed = window(g, closed=True)
    opened = window(g)
    W, B, _, _ = view(s, opened)
    H = k @ m @ np.hstack((W, B))
    fake = s[1] @ g.f.ring()
    q = np.zeros((g.n + g.k, 3))
    q[:n, :2] = g.basis()[:, :2]
    q[n:, 2] = fake
    base = tau(g.cell.oil, 1.0)
    out = []
    for i, j in (
        (0, 0),
        (0, 1),
        (0, 2),
        (1, 0),
        (1, 1),
        (1, 2),
        (2, 0),
        (2, 1),
        (2, 2),
        (3, 3),
    ):
        times = (base, base * 100, base * 10000, np.inf)
        oil, glass = times[i], times[j]
        shut = evolve(g, closed, oil, glass)
        free = evolve(g, opened, oil, glass)
        for t in LEVELS:
            a = shut(q, t)
            b = free(q, t)
            mid = free(shut(q, 0.5 * t), 0.5 * t)
            vals = H @ mid
            out.append(
                dict(
                    oil=i,
                    glass=j,
                    time=t,
                    metal40=40 * vals[0],
                    inside=vals[1],
                    outside=vals[2],
                    closed=H @ a[:, 1],
                    open=H @ b[:, 1],
                    mClosed=40 * H @ a[:, 0],
                    mOpen=40 * H @ b[:, 0],
                    err=max(abs(mid[n - 1] - np.exp(-t / oil) * q[n - 1])),
                )
            )
    csvfile("vane-leak", out)
    return out


def variations(power=9):
    """Direct FEM at every scrambled Sobol point. Rebuild each chamber,
    mask and both open and closed solutions. Reference uses the same mesh
    policy, rather than attributing a mesh change to a sensor tolerance.
    """
    designs = []
    pitch = 0.25
    k0 = score(electrode(pitch=pitch), full=True)[4]
    coords = qmc.Sobol(d=18, scramble=True, seed=309203).random_base2(power) * 2 - 1
    meta = []
    for i, u in enumerate(coords):
        if i % 64 == 0:
            print("poses", i, flush=True)
        r, b, c = REF.ends + u[:3] * 0.05
        gap = 1.0 + 0.05 * u[3]
        motion = 0.025 * u[4]
        wall = 1.0 + 0.05 * u[5]
        cell = replace(
            REF,
            ends=(r, b, c),
            thick=wall,
            pitch=pitch,
            glass=4.6 + 0.10 * u[6],
            oil=2.76 + 0.06 * u[7],
        )
        g = Glass(cell)
        t = (0.0, 1.0, 10.0, 60.0, 600.0, 28800.0)[min(5, int((u[8] + 1) * 3))]
        s = g.section(t)
        w, y, _, _ = view(s, window(g, gap))
        C = combined(3)
        cap = C @ bias(g, gap, motion)
        A = C @ w @ g.basis()
        k1 = np.linalg.inv(A[:, :2])[1]
        k2 = (
            np.linalg.inv(C @ view(g.section(), window(g, gap))[0] @ g.basis()[:, :2])[
                1
            ]
            if t != 28800.0
            else k1
        )
        x = 40.0 * np.sign(u[9])
        gain = 1 + 0.005 * u[10:12]
        noise = 0.004 * u[12:14]
        contact = 0.10 * u[14]
        local = 0.01 * u[15:17]
        dry = 0.05 * u[17]
        outside = C @ y[:, 0] * dry
        meta.append(
            dict(
                index=i,
                a=r,
                b=b,
                c=c,
                gap=gap,
                motion=motion,
                wall=wall,
                glass=cell.glass,
                oil=cell.oil,
                t=t,
                metal=x,
                gainR=gain[0],
                gainQ=gain[1],
                readR=noise[0],
                readQ=noise[1],
                contact=contact,
                patchR=local[0],
                patchQ=local[1],
                outside=dry,
            )
        )
        for y0 in (-1.0, 0.0, 1.0):
            incoming = A[:, 0] * x + A[:, 1] * y0 + cap * contact
            raw = incoming * gain + noise
            full = raw + (cap * local + outside) * gain
            designs.append(
                dict(
                    index=i,
                    source=y0,
                    nominal=k0 @ raw,
                    extra=k0 @ full,
                    known=k2 @ full,
                    exact=k1 @ full,
                    quiet=k1 @ raw,
                    local=k1 @ (gain * cap * local),
                    outside=k1 @ (outside * gain),
                    shape=k2 @ (A[:, 0] * x),
                )
            )
    out = []
    for y0 in (-1.0, 0.0, 1.0):
        for which in ("nominal", "extra", "known", "exact", "quiet"):
            v = np.array([d[which] for d in designs if d["source"] == y0])
            err = abs(v - y0)
            out.append(
                dict(
                    source=y0,
                    mode=which,
                    mean=(v - y0).mean(),
                    p50=np.median(err),
                    p95=np.quantile(err, 0.95),
                    worst=err.max(),
                    missed=int((err >= GATE).sum()),
                    index=int(err.argmax()),
                )
            )
    csvfile("vane-trials", designs)
    csvfile("vane-inputs", meta)
    csvfile("vane-stats", out)
    return dict(n=len(meta), stats=out)


def resolve():
    rows = []
    for h in (0.32, 0.20, 0.15, 0.12, 0.09, 0.075):
        for rev in (False, True):
            a = score(replace(REF, pitch=h, reverse=rev))
            rows.append(dict(**a, flip=rev))
    csvfile("vane-mesh", rows)
    return rows


def onefactor(k):
    rows = []
    for name, unit in (
        ("a", 0.05),
        ("b", 0.05),
        ("c", 0.05),
        ("gap", 0.05),
        ("blade", 0.025),
        ("thick", 0.05),
        ("glass", 0.10),
        ("oil", 0.06),
        ("radius", 0.10),
        ("top", 0.10),
    ):
        for sig in (-1, 1):
            u = unit * sig
            c = REF
            gap = 1.0
            z = 0.0
            if name in ("a", "b", "c"):
                ends = np.array(c.ends)
                ends["abc".index(name)] += u
                c = replace(c, ends=tuple(ends))
            elif name == "gap":
                gap += u
            elif name == "blade":
                z = u
            else:
                c = replace(c, **{name: getattr(c, name) + u})
            a, _, _, A, _, *_ = score(c, gap=gap, blade=z, full=True)
            rows.append(
                dict(
                    name=name,
                    delta=u,
                    metal40=40 * k @ A[:, 0],
                    ring=k @ A[:, 1],
                    bias=0.1 * k @ [a["capA"], a["capB"]],
                    matched=0.1 * a["offset"],
                )
            )
    csvfile("vane-shift", rows)
    return rows


def run():
    ref, g, s, _, k, m, _, _ = score(REF, full=True)
    print("static", flush=True)
    data = dict(
        main=ref,
        alias=alias(g, s, m, k),
        edge=edge(g, s, m),
        poses=stability(g, k, m),
        beam=beam(),
        handle=grip(),
        series=leakage(g, s, m, k),
        mesh=resolve(),
        shifts=onefactor(k),
    )
    print("search", flush=True)
    data["grid"] = grid()
    data["trials"] = variations()
    write("vane", data)


if __name__ == "__main__":
    run()
