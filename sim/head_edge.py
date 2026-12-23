"""Control the open air boundary at a finite glass rim.

For a grounded housing extending from radius R to B under uniform glass.
The back of the grounded foil is kept shielded. The bound concerns the
front pressure only. It does not justify replacing curved or tilted gaps
by planar ones. See /gallium/force/window. Lengths in millimetres.
"""

from math import pi, e, sin, exp
from functools import lru_cache
import numpy as np
from .head_wall import result, moment_limits


@lru_cache(maxsize=1024)
def rim(
    R,
    n,
    B=13,
    radius=12,
    steps=2048,
    weight=True,
    dh=2,
    t=100,
    dt=3,
    er=6,
    de=0.15,
    d=6,
    dd=0.05,
    support=4,
):
    h = n / 1000
    t, dt, dh = [x / 1000 for x in [t, dt, dh]]
    # A ball around the source crosses only the dielectric interface.
    a = min(t - dt, d - dd, R - support) - 1e-3
    gap = h - dh
    if not (a > 0 and gap > 0 and 0 < R < B and radius + gap < B):
        raise ValueError("No separating layer")
    phase = 0.10
    lam = (pi / 2 - phase) / max(t + dt, h + dh) - 1 / R
    # Bound at both sides, then propagate it to the middle cylinder.
    A = 3 / (4 * pi * a * sin(phase))
    middle = (R + B) / 2
    mid = 2 * A * exp(-lam * (B - R) / 2)
    # The derivative on the flat grounded plane is bounded by 3/(2g)
    # times the upper potential difference on a hemisphere of radius g.
    grad = 1.5 / gap
    inner = min(radius, middle - gap)
    if not lam > 0 or inner <= support:
        raise ValueError("Invalid guard or source radius")
    inside = 2 * mid * grad + pi * inner**2 * (mid * grad) ** 2
    # In the narrow outer band use an upper bound for both the pressure
    # influence function and the one-sign profile of the infinite stack.
    m2, m4, _ = moment_limits(h, t, er, d, dh, dt, de, dd)
    s = np.linspace(inner, radius, steps + 1)
    left, r = s[:-1], s[1:]
    dist = left - support
    near = np.minimum(
        1 / e, np.minimum(4 * m2 / (e * dist) ** 2, 27 * m4 / (2 * e**3 * dist**4))
    ) / (pi * dist**2)
    # Inside a radial bin the field error is largest at its outer edge.
    field = grad * (mid + A * np.exp(lam * (r + gap - B)))
    # Optional tighter bound from the measured stiffness and a minimum
    # bending rigidity. Set weight=False to use just 0<=g<=1.
    influence = (
        np.minimum(
            1,
            np.sqrt(
                1000 * ((radius - left) * 1e-3) ** 3 / (6 * pi * left * 1e-3 * 1.5e-5)
            ),
        )
        if weight
        else 1.0
    )
    outer = pi * np.diff(s * s) @ (influence * field * (field + 2 * near))
    return dict(
        rate=lam,
        A=A,
        mid=mid,
        gradient=grad * mid,
        inside=inside,
        outside=float(outer),
        extra=inside + float(outer),
    )


def open_result(R, n, f, B=13, radius=12, steps=2048, weight=False, offset=0, **kwargs):
    if offset < 0 or (offset and weight):
        raise ValueError("Use the unweighted envelope for lateral tolerances.")
    read = kwargs.pop("read", 8)
    base = result(R - offset, n, f, read=read - offset, **kwargs)
    w = dict(dh=2, t=100, dt=3, er=6, de=0.15, d=6, dd=0.05, support=4)
    w.update({k: v for k, v in kwargs.items() if k in w})
    loss = rim(R + offset, n, B - offset, radius + offset, steps, weight, **w)
    wmin = 1 / (
        1
        + (f + w["dh"] + (w["t"] + w["dt"]) / (w["er"] - w["de"]))
        / (1000 * (w["d"] - w["dd"]))
    )
    norm = wmin**2 * (1 - base["eta"]) ** 2 / (pi * base["inner"] ** 2)
    floor = norm * (1 - base["wall"] - base["depth"])
    inc = loss["extra"] / floor if base["ratio"] else None
    return dict(
        **base,
        B=B,
        offset=offset,
        steps=steps,
        weighted=weight,
        floor=floor,
        **loss,
        increment=inc,
        ceiling=base["ratio"] + inc if inc is not None else None,
    )


def run():
    from .force_report import sheet, store
    from .head_range import NEAR, FAR
    from .head_read import plan

    rows = [
        open_result(R, n, f, B=b, weight=a)
        for R, b in [
            (8, 13),
            (9, 13),
            (10, 13),
            (11, 13),
            (12, 13),
            (10, 12.6),
            (10, 13.5),
            (10, 14),
        ]
        for n in NEAR
        for f in FAR
        for a in [False, True]
    ]
    sheet("head-edge", rows)
    brief = [x for x in rows if x["clear"] == 10 and x["B"] == 13 and not x["weighted"]]
    reference = [open_result(10, 65, 300, steps=s) for s in (32, 128, 512, 2048, 8192)]
    variants = [x for x in rows if x["near"] == 65 and x["far"] == 300]
    sheet("head-proof", reference)
    tolerances = [
        open_result(10, n, f, offset=q)
        for q in [0, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2]
        for n in NEAR
        for f in FAR
    ]
    sheet("head-alignment", tolerances)
    score = []
    for delay in [0.67, 0.68, 0.75, 0.80, 0.95]:
        for err in [0.005, 0.01, 0.015, 0.03, 0.05]:
            for spread in [0, 0.01, 0.02, 0.05]:
                for bg in [0, 0.0001, 0.001, 0.01]:
                    score.append(
                        dict(
                            delay=delay,
                            err=err,
                            spread=spread,
                            bg=bg,
                            **plan(
                                10,
                                65,
                                300,
                                delay,
                                err,
                                bg,
                                spread,
                                edge=True,
                                offset=0.05,
                            ),
                        )
                    )
    sheet("head-lifetime", score)
    store(
        "head-edge",
        dict(
            layout=brief,
            tests=variants,
            offsets=tolerances,
            mesh=reference,
            examples=[
                x
                for x in score
                if x["delay"] == 0.68 and x["spread"] == 0.02 and x["err"] == 0.03
            ],
        ),
    )


if __name__ == "__main__":
    run()
