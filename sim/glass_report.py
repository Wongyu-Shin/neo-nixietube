"""A 633 nm in-plane optical companion for the double-sided PCB experiment."""

from __future__ import annotations
import argparse
from dataclasses import replace
from multiprocessing import get_context

import numpy as np
from scipy.optimize import least_squares
from .distribution import PUBLIC
from .feedback_report import csvfile
from .pulse_report import write
from .glass_edge import (
    alloy,
    amplitude,
    shot,
    tuned,
    Light,
    N,
    R0,
    DR,
    measure,
    phase_mean,
)
from .glass_phase import skin, launch, normalized
from .glass_hull import bearings, continuous, atlas, interval, match
from .glass_bend import trace, cover, PHOTO

POWER = 16
ANGLES = bearings()
RADIUS = np.arange(4600.0, 4820.125, 0.25) / 1000
SETS = [
    ("near", (0.0, 1.5, 3.0), (3.0, 3.0)),
    ("skin", (0.0, 1.5, 3.0), (2.0, 4.0)),
    ("wide", (0.0, 3.0, 6.0, 10.0), (3.0, 3.0)),
    ("far", (0.0, 3.0, 6.0, 10.0, 13.0, 16.0, 20.0), (3.0, 3.0)),
]
NOW = 4.6873819
MIRROR = 4.689


def split(s, r=MIRROR, width=0.05, inner=0.0, outer=3.0):
    return s.sample([(r - width, skin(inner)), (r, skin(outer))])


def wrap(S):
    return dict(through=S[0], q=S[1] / S[0], u=S[2] / S[0], v=S[3] / S[0])


def paths():
    a = tuned().theta
    shift = []
    for pol in "sp":

        def f(x):
            return amplitude(x, pol, surface=1.0)

        d = 0.00001
        phase = np.angle(f(a + d) / f(a - d)) / (2 * np.deg2rad(d))
        shift.append(-phase / (N * np.cos(np.deg2rad(a)) * 2 * np.pi) * 0.633)
    modes = [
        ("buried", Light()),
        ("long", Light(length=40)),
        ("slotted", Light(theta=81)),
        ("closed", replace(tuned(), side="out")),
        ("broad", replace(tuned(), sigma=1.50)),
        ("focus", tuned()),
    ]
    beams = [
        dict(
            key=key,
            L=o.length,
            theta=o.theta,
            spread=o.sigma,
            slit=o.slit,
            side=o.side,
            **measure(o, power=POWER),
        )
        for key, o in modes
    ]
    t = np.arange(70.0, 89.26, 0.25)
    curves = []
    for name, o in (
        ("noSlot", tuned()),
        ("slot", tuned(slit=0.50)),
        ("inverted", tuned(side="out")),
    ):
        a1 = [
            dict(key=name, theta=k, **measure(replace(o, theta=k), power=13)) for k in t
        ]
        curves += a1
    csvfile("edge-angles", curves)
    csvfile("edge-port", beams)
    theta = np.degrees(np.arcsin(N * np.cos(np.deg2rad(a))))
    delay = np.angle(
        amplitude(a, "p", surface=1.0) / amplitude(a, "s", surface=1.0), deg=True
    )
    return dict(
        theta=a,
        external=theta,
        shift=shift,
        delay=delay,
        beams=beams,
        curves=curves,
        ideal=phase_mean(R0 - DR) - phase_mean(R0),
        n=N,
    )


def sensitivity():
    def item(key, dx=0.0, angle=0.0, shift=0.0, depth=0.0, radius=MIRROR):
        b = shot(tuned(x=R0 + dx, theta=tuned().theta + angle), POWER, vector=True)
        if depth:
            s, p = b.powers(radius, outer=R0, trail=((alloy(633.0), depth),))
        else:
            s, p = b.scan([radius], center=shift)[:, 0]
        s0, p0 = b.powers(0.0)
        return dict(
            key=key,
            dx=dx,
            angle=angle,
            shift=shift,
            depth=depth,
            r=radius,
            s=s,
            p=p,
            ratio=p / s,
            C=1 - p * s0 / (s * p0),
        )

    rows = [item("start", radius=R0), item("moved")]
    for sign in (1, -1):
        rows.extend(
            [
                item("angle", angle=sign * 0.03),
                item("offset", dx=sign * 0.005),
                item("center", shift=sign * 0.005),
            ]
        )
    for depth in (1.0, 2.0, 5.0, 8.0, 10.0, 15.0, 20.0, 30.0, 40.0, 60.0, 80.0):
        rows.append(item("film", depth=depth))
    csvfile("edge-metal", rows)
    both = [shot(tuned(x=x), POWER, vector=True) for x in (4.58, 4.70)]

    def values(b, r, g, h):
        s0, p0 = b.powers(0.0)
        s, p = b.powers(r - 0.050, skin(g), r, skin(h), mantle=None)
        return 1 - p * s0 / (s * p0)

    layers = []
    for g in [
        0.0,
        1.0,
        2.0,
        3.0,
        4.0,
        5.0,
        6.0,
        7.0,
        8.0,
        9.0,
        10.0,
        12.0,
        15.0,
        20.0,
        30.0,
        40.0,
    ]:
        for r in [R0, MIRROR]:
            for inner in [g, 0.0] if g > 0 else [0.0]:
                x, y = [values(b, r, inner, g) for b in both]
                layers.append(
                    dict(inner=inner, outer=g, r=r, inward=x, outward=y, ratio=y / x)
                )
    csvfile("edge-void", layers)
    return dict(rows=rows, layers=layers)


def lines(spot):
    radii = np.r_[0.0, np.arange(4600.0, 4821.0, 1.0) * 0.001]
    gaps = [0.0, 1.0, 2.0, 3.0, 5.0, 10.0, 15.0, 20.0]
    values = []
    for g in gaps:
        delta = spot.change(skin(g))
        j = np.argsort(spot.first)
        counts = np.searchsorted(spot.first[j], radii, side="right")
        H = (
            spot.dry.sum(axis=1)[:, None]
            + np.pad(delta[:, j].cumsum(axis=1), ((0, 0), (1, 0)))[:, counts]
        )
        for r, z in zip(radii, H.T):
            values.append(dict(g=g, r=r, **wrap(z / spot.pair.ray.count)))
    csvfile("edge-plane", values)
    return [
        v
        for i, v in enumerate(values)
        if i % len(radii) in [0, 90] or (i % len(radii) - 1) % 5 == 0
    ]


def double(spot):
    original = split(spot)
    target = normalized(original)

    def z(q):
        return split(spot, 4.695, 0.005, *q)

    sol = least_squares(
        lambda q: 1000 * (normalized(z(q)) - target)[:2],
        (0.06, 9.77),
        bounds=(0.0, 10.0),
    )
    if not sol.success or np.linalg.norm(sol.fun) > 1e-6:
        raise ArithmeticError("unmatched pair")
    pair = [(MIRROR, 0.050, 0.0, 3.0), (4.695, 0.005, *sol.x)]

    def compare(s, n, seed):
        out = [split(s, *a) for a in pair]
        return [
            dict(power=n, seed=seed, r=r, width=h, inner=x, outer=y, **wrap(u))
            for (r, h, x, y), u in zip(pair, out)
        ]

    rows = compare(spot, POWER, 491)
    for n in [17, 18, 19, 20]:
        for seed in (491, 19, 8170):
            rows.extend(compare(launch(shot(tuned(), n, seed, True)), n, seed))
    csvfile("edge-match", rows)
    return rows


def pose(spot):
    dry = normalized(spot.sample())[:2]
    tests = [
        ("nominal", tuned(), 0.0),
        ("thick", tuned(t=0.171), 0.0),
        ("thin", tuned(t=0.169), 0.0),
        ("up", tuned(theta=tuned().theta + 0.03), 0.0),
        ("down", tuned(theta=tuned().theta - 0.03), 0.0),
        ("broad", tuned(width=0.055), 0.0),
        ("fan", tuned(fan=0.20), 0.0),
        ("shift", tuned(x=4.705), 0.0),
        ("right", tuned(), 0.005),
        ("left", tuned(), -0.005),
    ]
    values = []
    for key, o, c in tests:
        t = launch(shot(o, POWER, vector=True), center=c)
        a = normalized(t.sample())[:2]
        z = normalized(split(t))[:2]
        w = z + dry - a
        values.append(dict(key=key, q=z[0], u=z[1], dq=a[0], du=a[1], cq=w[0], cu=w[1]))
    csvfile("edge-pose", values)
    return values


def bendtest(mount, source=None):
    if source is None:
        source = tuned()
    rows = []
    for h in [1.0, 1.08]:
        plate = cover(h, mount)

        def flat(x, r):
            return trace(radius=r, photo=0.0, power=POWER, o=replace(source, x=x))["q"][
                :2
            ]

        def measured(x=source.x, c=PHOTO, pieces=16):
            return trace(
                plate, photo=c, pieces=pieces, power=POWER, o=replace(source, x=x)
            )["q"][:2]

        ref = flat(source.x, plate.contact)
        a = measured(c=0.0) - ref
        b = measured() - ref
        check = measured(pieces=24) - ref
        v = measured(5.0) - flat(5.0, 0.0)
        if h == 1.0:
            gain = b[1] / v[1]
        residual = b - gain * v
        rows.append(
            dict(
                key=mount,
                h=h,
                r=plate.contact,
                deflection=plate.table[0, 0] * 1000,
                q=ref[0],
                u=ref[1],
                bowQ=a[0],
                bowU=a[1],
                totalQ=b[0],
                totalU=b[1],
                refQ=v[0],
                refU=v[1],
                gain=gain,
                errorQ=residual[0],
                errorU=residual[1],
                convergence=max(abs(check - b)),
            )
        )
    return rows


def motion(
    spot,
    export=True,
    interval=25.0,
    exposures=(0.0, 1.0, 2.0, 5.0, 10.0, 20.0, 25.0),
    outer=3.0,
    width=0.05,
    inner=0.0,
    now=NOW,
):
    order = np.argsort(spot.first)

    # Integral of each analyzer channel must be taken before division.
    def prefix(g):
        delta = spot.change(skin(g))
        return np.pad(delta[:, order].cumsum(axis=1), ((0, 0), (1, 0)))

    D = spot.dry.sum(axis=1)
    A = prefix(inner)
    B = prefix(outer)
    rows = []
    for exposure in exposures:
        for age in np.arange(0.0, 301.0, interval):
            r = now + age * 0.00015
            tape = r + np.arange(-50, 51) * exposure * 0.00015 / 101
            i, j = np.searchsorted(
                spot.first[order], [tape - width, tape], side="right"
            )
            H = (D[:, None] + A[:, i] + B[:, j] - B[:, i]).mean(
                axis=1
            ) / spot.pair.ray.count
            rows.append(dict(exposure=exposure, age=age, r=r, **wrap(H)))
    if export:
        csvfile("edge-time", rows)
    return rows


def tables(case):
    name, gaps, skin_range = case
    spot = launch(shot(tuned(), POWER, vector=True))
    family = continuous(spot, RADIUS, gaps, skin_range)
    boxes = atlas(family, ANGLES)
    # Format (normal, bound, cell). Every bound is in units of 1e-6.
    boxes.astype("<i4").tofile(PUBLIC.parent / "optics" / ("edge-" + name + ".bin"))
    values = []
    for outer in [0.0, 1.0, 2.0, 3.0, 5.0, 10.0, 20.0]:
        for radius in [4.650, MIRROR, 4.700, 4.750]:
            H = split(spot, radius, outer=outer)
            z = normalized(H)[:2]
            for error in [0.0, 0.0005, 0.001, 0.002, 0.005]:
                span = interval(RADIUS, match(boxes, ANGLES, z, error))
                if outer <= gaps[-1] and (
                    not span or span[0] > radius or span[1] < radius
                ):
                    raise AssertionError("generating point rejected")
                a, b, k = (None, None, 0) if span is None else span
                values.append(
                    dict(
                        key=name,
                        r=radius,
                        edge=outer,
                        error=error,
                        lo=a,
                        hi=b,
                        count=k,
                        **wrap(H),
                    )
                )
    return values


def main(jobs=1):
    (PUBLIC.parent / "optics").mkdir(parents=True, exist_ok=True)
    with get_context("spawn").Pool(processes=jobs) as pool:
        outputs = pool.map_async(tables, SETS)
        bends = pool.map_async(bendtest, ["clamp", "slip"])
        spot = launch(shot(tuned(), POWER, vector=True))
        results = dict(
            physics=paths(),
            metal=sensitivity(),
            plane=lines(spot),
            twins=double(spot),
            errors=pose(spot),
            clock=motion(spot),
            accepted=len(spot.first),
            total=2**POWER,
            limit=spot.limit,
            bounces=np.unique(spot.pair.total),
            radii=RADIUS * 1000,
            axes=ANGLES,
            sets=[dict(key=key, gaps=g, oxide=o) for key, g, o in SETS],
        )
        bend = [a for rows in bends.get() for a in rows]
        summary = [a for rows in outputs.get() for a in rows]
    csvfile("edge-bending", bend)
    csvfile("edge-spans", summary)
    write(
        "edge",
        dict(
            **results,
            bends=bend,
            spans=[a for a in summary if a["r"] == MIRROR and a["edge"] == 3.0],
        ),
    )
    print(
        "11-bounce optical check",
        results["accepted"],
        "rays",
        len(summary),
        "cases",
        len(ANGLES),
        "directions",
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    main(cli.parse_args().jobs)
