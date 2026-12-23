"""Rate-based alternative with a stationary, dry air gap.

Conditions and candidate observation times are hypotheses for a sealed
laboratory witness. This is not a table of resistivities or measured data.
"""

from __future__ import annotations
from dataclasses import replace
import numpy as np
from scipy.stats import qmc
from .oil_shutter import electrode
from .vane_relax import Record, fit, certify, cost, schedule, states, T, CLOCK, READ
from .pulse_report import write
from .feedback_report import csvfile

RATIOS = (0.1, 0.5, 1.0, 2.0, 3.0, 5.0, 10.0, 20.0, 50.0, 100.0)
REF = electrode(pitch=0.185)
TIME = schedule(64.0, 24)
EXAMPLES = (("dual", 0.3, 5.0, 2), ("fixed", 1.0, 5.0, 1), ("coin", 0.3, 10.0, 1))
FILM = T * 1.0e-5
ERR = 0.005


def design(key, h=0.185):
    if key == "coin":
        return electrode(2.5, 9.5, 0.0, pitch=h)
    return electrode(pitch=h)


def fixture(key, cell, gap, t=28800.0):
    a = Record(cell, gap, t)
    if key == "coin":
        a.lead[1, :] = 0.0
    return a


def experiment():
    data = []
    for key, gap, _, _ in EXAMPLES:
        a = fixture(key, design(key), gap)
        for ratio in RATIOS:
            sign = a.signal(ratio, TIME)
            y = sign @ a.sources
            A = np.c_[y[:, :2], sign[:, a.n :]]
            k, c = certify([A], TIME)
            r = fit(y, TIME)
            short = a.dry(ratio, CLOCK)
            z = fit(short)
            data.append(
                dict(
                    key=key,
                    ratio=ratio,
                    alias=max(abs(y[:, 1] - y[:, 2])),
                    simple=None if z is None else READ * np.linalg.norm(z, 1),
                    read=None if r is None else READ * np.linalg.norm(r, 1),
                    miss=None if r is None else cost(r, A),
                    worst=c,
                    metal=k @ A[:, 0],
                    inside=k @ A[:, 1],
                    outside=max(abs(k @ A[:, 2:])),
                    budget=READ * np.linalg.norm(k, 1),
                    count=sum(abs(k) > 1.0e-6),
                )
            )
    csvfile("vane-time-grid", data)
    return data


def sweep():
    rows = []
    for key, gap, ratio, _ in EXAMPLES:
        a = fixture(key, design(key), gap)
        for end in (8.0, 16.0, 32.0, 48.0, 64.0, 96.0):
            t = schedule(end)
            B = a.block(ratio, t)
            for deg in (1, 2):
                k, e = certify([B], t, degree=deg)
                rows.append(
                    dict(
                        key=key,
                        ratio=ratio,
                        degree=deg,
                        end=end,
                        time=end * T,
                        err=e,
                        read=READ * sum(abs(k)),
                    )
                )
    csvfile("vane-time-length", rows)
    one = []
    for r in (1.0, 1.5, 2.0, 2.5, 3.08, 3.5, 4.0, 4.5, 5.0, 6.0, 7.0, 8.0, 9.0):
        a = fixture("coin", electrode(r, 9.5, 0.0, pitch=0.23), 0.3)
        for ratio in (3.0, 5.0, 10.0, 20.0, 30.0):
            B = a.block(ratio, TIME)
            k, e = certify([B], TIME)
            one.append(dict(r=r, ratio=ratio, worst=e, read=READ * sum(abs(k))))
    csvfile("vane-time-coin", one)
    return rows, one


def source_frame(a, ratio, t=TIME):
    H = a.signal(ratio, t)
    v = H @ a.sources
    M = np.c_[v[:, :2], H[:, a.n :]]
    return v, M


def training(key, gap, ratio, degree):
    rings = design(key)
    variants = []
    for dr in (0.0, -0.01, 0.01):
        a = fixture(key, rings, gap + dr)
        variants.extend(states(a, TIME, ratio, 0.05, FILM, ERR))
    point = certify(variants[:1], TIME, degree=1)
    first = certify(variants, TIME, degree=1)
    second = certify(variants, TIME, degree=2)
    result = first if degree == 1 else second
    a = fixture(key, rings, gap)
    Y, B = source_frame(a, ratio)
    k, e = result
    if key == "coin" and np.max(abs(k[1::2])) > 1.0e-8:
        raise ArithmeticError("unused pickup")
    if abs(max(cost(k, w) for w in variants) - e) > 1.0e-6:
        raise ArithmeticError("replay")
    # A necessary range check independent of the charge weights. Remove
    # every polynomial drift admitted by this readout and bound each
    # detrended datum with its own row of the projection matrix.
    P = np.column_stack([(TIME / TIME[-1]) ** i for i in range(degree + 1)])
    projection = np.kron(np.eye(len(P)) - P @ np.linalg.pinv(P), np.eye(2))
    envelope = np.zeros(len(k))
    for state in variants:
        h = projection @ state
        bound = (
            40 * abs(h[:, 0])
            + abs(h[:, 1])
            + np.max(abs(h[:, 2:]), axis=1)
            + READ * abs(projection).sum(axis=1)
        )
        envelope = np.maximum(envelope, bound)
    summary = []
    for name, (w, limit) in zip(("point", "line", "curve"), (point, first, second)):
        y = w @ Y
        summary.append(
            dict(
                name=name,
                k=w,
                n=len(variants),
                limit=limit,
                largest=max(cost(w, v) for v in variants),
                reference=cost(w, B),
                inside=y[1],
                metal40=40 * y[0],
                disk=y[3],
                alias=y[2],
                center=y[4],
                maxDry=max(abs(w @ B[:, 2:])),
                read=READ * sum(abs(w)),
                points=sum(abs(w) > 1.0e-6),
            )
        )
    leak = []
    for expo in (0, 20, 19, 18, 17, 16, 15, 14, 13):
        film = T * 1.0e12 * 10.0 ** (-expo) if expo else 0.0
        A = a.block(ratio, TIME, film)
        leak.append(
            dict(
                key=key,
                exponent=expo,
                limit=cost(k, A),
                m=40 * k @ A[:, 0],
                r=k @ A[:, 1],
                outer=max(abs(k @ A[:, 2:])),
                alias=k @ A[:, 2:] @ a.sources[a.n :, 2],
            )
        )
    history = []
    for i, x in enumerate(TIME):
        for j in range(2):
            u = 2 * i + j
            history.append(
                dict(
                    key=key,
                    id=i,
                    time=x * T,
                    scaled=x,
                    ch=j,
                    k=k[u],
                    plain=point[0][u],
                    m=Y[u, 0],
                    rim=Y[u, 1],
                    alias=Y[u, 2],
                    disk=Y[u, 3],
                    center=Y[u, 4],
                )
            )
    return dict(
        key=key,
        gap=gap,
        ratio=ratio,
        degree=degree,
        summary=summary,
        aliasTotal=a.sources[:, 2].sum(),
        radius=a.g.r[:-1],
        fit=k,
        Y=Y,
        geo=k @ B[:, 2:],
        dry=B[:, 2:],
        leak=leak,
        history=history,
        envelope=envelope,
        highpass=projection[::2, ::2],
    )


def verify(trained, power=7):
    out = []
    detail = []
    # A different mesh, never used for the weights. Compare error
    # surfaces at the very same point with and without rate uncertainty.
    for d in trained:
        key, gap, ratio, k = (d[y] for y in ("key", "gap", "ratio", "fit"))
        k0 = d["summary"][0]["k"]
        for h in (0.32, 0.22, 0.155, 0.11, 0.09):
            for rev in (False, True):
                a = fixture(key, replace(design(key, h), reverse=rev), gap)
                B = a.block(ratio, TIME)
                detail.append(
                    dict(
                        key=key,
                        step=h,
                        reverse=rev,
                        point=cost(k0, B),
                        bound=cost(k, B),
                        m=40 * k @ B[:, 0],
                        r=k @ B[:, 1],
                        outer=max(abs(k @ B[:, 2:])),
                    )
                )
        print("holdout", key, flush=True)
        for i, u in enumerate(
            2 * qmc.Sobol(d=12, scramble=True, seed=78124).random_base2(power) - 1
        ):
            c = design(key, 0.245)
            first = np.array(c.ends)
            scale = 1.0 + u[0] * 0.05
            gscale = 1.0 + u[1] * 0.05
            dx = gap + u[2] * 0.01
            gain = 1 + u[3:5] * ERR
            film = FILM * (1.0 + u[5]) / 2.0
            c = replace(
                c,
                thick=1.0 + 0.01 * u[6],
                oil=2.76 + 0.02 * u[7],
                glass=4.6 + 0.04 * u[8],
                ends=tuple(first + 0.015 * u[9 : 9 + len(first)]),
                reverse=bool(i % 2),
            )
            a = fixture(key, c, dx)
            X = a.block(ratio * gscale / scale, TIME / scale, film * scale)
            X *= np.tile(gain, len(TIME))[:, None]
            first = np.pad(c.ends, (0, 3 - len(c.ends)))
            out.append(
                dict(
                    key=key,
                    i=i,
                    gap=dx,
                    oil=scale,
                    glass=gscale,
                    film=film,
                    gainR=gain[0],
                    gainQ=gain[1],
                    thick=c.thick,
                    epsO=c.oil,
                    epsG=c.glass,
                    r0=first[0],
                    r1=first[1],
                    r2=first[2],
                    point=cost(k0, X),
                    robust=cost(k, X),
                    m=40 * k @ X[:, 0],
                    r=k @ X[:, 1],
                    dry=max(abs(k @ X[:, 2:])),
                )
            )
    csvfile("vane-time-mesh", detail)
    csvfile("vane-time-inputs", out)
    result = []
    for d in trained:
        for how in ("point", "robust"):
            x = [row[how] for row in out if row["key"] == d["key"]]
            result.append(
                dict(
                    key=d["key"],
                    method=how,
                    n=len(x),
                    median=np.median(x),
                    p95=np.quantile(x, 0.95),
                    worst=max(x),
                    failed=sum(v >= 0.5 for v in x),
                    index=np.argmax(x),
                )
            )
    return result, detail


def unsteady(trained):
    from .vane_motion import sequence

    rows = []
    for d in trained:
        cell = design(d["key"], 0.215)
        a = fixture(d["key"], cell, d["gap"])
        rows.extend(sequence(a, d, TIME))
        print("changing", d["key"], flush=True)
    csvfile("vane-time-shape", rows)
    return rows


def report():
    grid = experiment()
    length, coin = sweep()
    trained = [training(*config) for config in EXAMPLES]
    csvfile("vane-time-trace", [r for d in trained for r in d.pop("history")])
    csvfile("vane-time-sheet", [r for d in trained for r in d["leak"]])
    for d in trained:
        print(d["key"], [x["largest"] for x in d["summary"]], flush=True)
    hold, details = verify(trained)
    motion = unsteady(trained)
    write(
        "vane-time",
        dict(
            grid=grid,
            tau=T,
            times=TIME,
            trained=trained,
            check=hold,
            mesh=details,
            coin=coin,
            length=length,
            motion=motion,
        ),
    )


if __name__ == "__main__":
    report()
