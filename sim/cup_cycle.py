"""Charge change over a closed mechanical cycle, with independent centre resets.

Each recording starts with a stationary reference. Inward travel precedes
contact. Outward travel follows separation. The two voltages are always
decoded with their own clocks. Add the increments without reversing the
instrument polarity. Only the endpoint estimator is independent of speed.

See the derivation at /gallium/cups/return. The unchanged instrument and
support geometry must coincide at each matched endpoint outside the small
volumes for the two heads. Remaining displacement errors require a separate
allowance. All charge values below are in fC, voltages in mV, lengths in mm.
"""

from dataclasses import dataclass, asdict, replace
from math import pi
from pathlib import Path
import csv
import numpy as np
from .cup_trace import (
    DEFAULT,
    FULL,
    CLOCK,
    Event,
    simulate,
    times,
    convert,
    integral,
    recover,
    queries,
)
from .cup_noise import inputs, Noise
from .cup_bound import certificate
from .cup_runs import solution
from .cup_shape import Tubes, LAB
from .cup_files import table


def hat(radius=2.4, half=2.75, delta=0.5):
    # Upper bound on electrostatic capacity of the excluded core. Trial
    # potential 1 inside, separable linear ramps to zero outside.
    radial = (2 * half + 2 * delta / 3) * (radius / delta + 0.5)
    axial = 2 / delta * (radius**2 / 2 + radius * delta / 3 + delta**2 / 12)
    # Round eps0 upward in pF/mm and use the maximum dielectric constant
    # everywhere in the hat shell, including in the radial gap.
    pf = 2 * pi * 0.00886 * 4.6 * (radial + axial)
    assert pf < 11.31 and radius + delta < 3.05 and half + delta < 5.0
    return dict(
        radius=radius, half=half, width=delta, radial=radial, axial=axial, cap=pf
    )


@dataclass(frozen=True)
class Budget:
    heads: float = 3200.0  # over both heads and all four states
    static: float = 800.0  # TV at two reference states (all exterior sources)
    changed: float = 10.0  # sum of two TV changes
    potential: float = 100.0  # maximum fixed effective bias
    capacitance: float = 100.0  # measured upper bound on row sensitivity in pF
    drift: float = 0.05  # sum of two absolute maximum potential changes
    repeat: float = 6.0  # independent paired registration error
    meter: float = 12.0  # maximum error for each separate increment


def bound(b=Budget()):
    if not all(0 <= v <= 1.0e7 for v in asdict(b).values()):
        raise ValueError("Provide finite nonnegative bounds")
    e = 0.00074
    assert certificate()["limits"][10]["parts_per_billion"] * 0.000000001 < e
    cap = 11.31
    assert hat()["cap"] <= cap
    # One common core at the centre, two at each parked comparison.
    parts = dict(
        heads=e * b.heads,
        static=e * b.static,
        changed=b.changed,
        geometry=e * 3 * cap * b.potential,
        bias=b.capacitance * b.drift,
        repeat=b.repeat,
        meter=2 * b.meter,
    )
    return dict(inputs=asdict(b), parts=parts, total=sum(parts.values()))


def decision(values, b=Budget(), area=4.62):
    if not 0 < area <= 1000:
        raise ValueError("Invalid reference area")
    x = np.asarray(values, float)
    if x.shape != (2,) or not np.all(np.isfinite(x)):
        raise ValueError("Expected two channels")
    e = bound(b)["total"]
    lo = x - e
    hi = x + e
    signs = bool((lo[0] > 0 and hi[1] < 0) or (hi[0] < 0 and lo[1] > 0))
    # Test overlap of G and -M, without *assuming* that they balance.
    a, b = max(lo[0], -hi[1]), min(hi[0], -lo[1])
    return dict(
        estimate=x,
        low=lo,
        high=hi,
        opposite=signs,
        balance=bool(a <= b),
        sum=[lo.sum(), hi.sum()],
        density=np.column_stack((lo, hi)) / (area * 1000),
    )


def matched(t, v, duration=0.4, p=DEFAULT):
    """Difference of the two stationary levels of each stroke after
    removing a constant bias current fitted only before motion. Values
    after arrival are averaged, so the measurand includes charge loss.
    """
    if (
        t.shape != v.shape
        or t.ndim != 1
        or len(t) < 32
        or not np.all(np.isfinite([t, v]))
        or np.any(np.diff(t) <= 0)
    ):
        raise ValueError("Check the raw samples")
    pre = (t >= -0.18) & (t <= -0.01)
    post = (t >= duration + 0.01) & (t <= duration + 0.055)
    if pre.sum() < 45 or post.sum() < 10 or t[0] > -0.16 or t[-1] < duration + 0.05:
        raise ValueError("Missing stationary windows")
    q = -1000 * (p.c * v + p.conductance * integral(t, v))
    time = t[pre]
    u = time - time.mean()
    slope = (u @ q[pre]) / (u @ u)
    corrected = q - q[pre].mean() - slope * (t - time.mean())
    return dict(
        y=corrected[post].mean(),
        bias=slope,
        pre=np.ptp(corrected[pre]),
        post=np.ptp(corrected[post]),
        start=pre.sum(),
        stop=post.sum(),
    )


def estimated_noise(channel, duration=0.4, p=DEFAULT, n=Noise()):
    t = times(channel, duration=duration)
    w = np.array([matched(t, v, duration, p)["y"] for v in np.eye(len(t))])
    a, b = inputs(t, p, n)
    return np.sqrt(w @ (a + b) @ w)


def ingest(file, duration=0.4):
    if not 0.2 <= duration <= 3.0:
        raise ValueError("Transit outside configured range")
    with Path(file).open(encoding="utf-8-sig") as f:
        c = csv.reader(f)
        if next(c, None) != ["t_s", "channel", "out_V"]:
            raise ValueError("Expected t_s,channel,out_V")
        values = [[], []]
        last = -np.inf
        for j, row in enumerate(c):
            if len(row) != 3 or row[1] != ("G", "M")[j % 2]:
                raise ValueError("Alternate G then M")
            t, z = float(row[0]), float(row[2])
            if not (
                np.isfinite(t)
                and abs(z) < FULL - FULL / 32768
                and -0.202 <= t <= duration + 0.080
                and (j == 0 or abs(t - last - 1 / CLOCK) <= 0.0001)
            ):
                raise ValueError(f"Check time or saturation at row {j + 2}")
            last = t
            values[j % 2].append((t, z))
    if not values[0] or len(values[0]) != len(values[1]):
        raise ValueError("Incomplete pair")
    return [np.array(v).T for v in values]


def difference(before, after, ti, to):
    """Compare the same displacement relative to a stationary centre.
    Both runs must follow the specified smootherstep. The final column in
    'a' below is the centre value of the inbound leg.
    """
    a, _ = recover(*before, duration=ti, at=np.r_[ti - queries(ti), ti])
    d, _ = recover(*after, duration=to)
    return d - a[:-1] + a[-1]


def pair(paths, durations=(0.4, 0.4), b=Budget()):
    legs = []
    inputs = []
    for path, duration in zip(paths, durations, strict=True):
        inputs.append(ingest(path, duration))
        legs.append([matched(t, v, duration) for t, v in inputs[-1]])
    if len(legs) != 2:
        raise ValueError("Expected the journeys inwards and outwards")
    delta = np.column_stack([difference(a, d, *durations) for a, d in zip(*inputs)])
    return dict(
        legs=legs,
        delta=delta,
        verdict=decision([a["y"] + d["y"] for a, d in zip(*legs)], b),
    )


def raw(t, v, duration=0.4, phase=0.0):
    samples = []
    for c in (0, 1):
        mark = times(c, phase, duration=duration)
        output, clip = convert(t, v[:, c], mark)
        if clip:
            raise ValueError("ADC clipped")
        samples.extend(
            dict(t_s=f"{at:.12f}", channel="GM"[c], out_V=f"{level:.14f}")
            for at, level in zip(mark, output)
        )
    return sorted(samples, key=lambda r: float(r["t_s"]))


PRE = Event(glass=0.0, metal=0.0)
ZERO = Event(glass=0.0, metal=0.0, voltage=(0.0, 0.0), shaft=((11.0, 0.0), (10.0, 0.0)))
LEGS = {
    "in": (PRE, True, 0.4),
    "out": (Event(), False, 0.4),
    "inSlow": (PRE, True, 0.67),
    "outFast": (Event(), False, 0.27),
    "blank": (PRE, False, 0.4),
    "moving": (replace(PRE, voltage=(60.0, -60.0)), False, 0.4),
    "seam": (replace(PRE, shaft=((0.0, 180.0), (0.0, -180.0))), False, 0.4),
    "bare": (replace(PRE, shaft=ZERO.shaft), True, 0.4),
    "stained": (replace(PRE, shaft=((2.0, 180.0), (3.0, -200.0))), False, 0.4),
    "loss": (Event(life=0.1), False, 0.4),
    "reverse": (Event(glass=-230.0, metal=230.0), False, 0.4),
    "one": (Event(glass=230.0, metal=0.0), False, 0.4),
    "small": (Event(glass=30.0, metal=-30.0), False, 0.4),
    "none": (ZERO, False, 0.4),
}
CASES = dict(
    normal=("in", "out"),
    unequal=("inSlow", "outFast"),
    same=("in", "blank"),
    offset=("in", "moving"),
    smudge=("in", "stained"),
    corner=("bare", "seam"),
    fast=("in", "loss"),
    flip=("in", "reverse"),
    unpaired=("in", "one"),
    sub=("in", "small"),
)


def packets(row):
    for duration, direction in sorted({(d, r) for e, r, d in LEGS.values()}):
        group = [k for k, (e, r, d) in LEGS.items() if d == duration and r == direction]
        t, out, q, vi = simulate(
            row, tuple(LEGS[k][0] for k in group), duration=duration, inward=direction
        )
        for k, v in zip(group, out):
            table("leg-" + k, raw(t, v, duration))
    paths = {k: LAB / f"metal-cups-leg-{k}.csv" for k in LEGS}
    combos = {}
    for k, legs in CASES.items():
        durations = tuple(LEGS[name][2] for name in legs)
        combos[k] = dict(
            names=legs, time=durations, **pair([paths[n] for n in legs], durations)
        )
    return dict(
        lines={k: v[2] for k, v in LEGS.items()},
        bounds=bound(),
        hat=hat(),
        cases=combos,
        noise={
            str(t): [estimated_noise(c, t) for c in (0, 1)] for t in (0.27, 0.4, 0.67)
        },
    )


def matched_fem():
    # Compare identical endpoints first, then introduce a different meniscus
    # or a deliberate change in stop position. Tests do not require a whole
    # time history and are independent of the 49-position source table.
    config = Tubes(exposed=26.0)

    def endpoint(t, mm, pitch):
        _, g = solution(("case", t, mm, pitch))
        shaft = 80.0 * g["lower"][:, 44] - 100.0 * g["upper"][:, 40]
        holder = g["drive"] @ np.array([100.0, -100.0])
        y = 230.0 * (g["pad"] - g["metal"])
        return shaft, holder, y, g["voltage"]

    out = []
    for pitch in (1.35, 0.9):
        first = endpoint(config, 0.0, pitch)
        last = endpoint(config, 49.0, pitch)
        for option, t, dc, dp in [
            ("fixed", config, 0.0, 0.0),
            ("waist", replace(config, flex=0.15), 0.0, 0.0),
            ("rim", replace(config, flex=-0.15), 0.0, 0.0),
            ("early", config, 0.0, -0.25),
            ("late", config, 0.0, 0.25),
            ("shift", config, 0.10, 0.10),
            ("open", config, 0.25, 0.0),
            ("slim", replace(config, swell=0.9), 0.0, 0.0),
            ("wide", replace(config, swell=1.1), 0.0, 0.0),
        ]:
            a = endpoint(t, dc, pitch) if dc or t != config else first
            b = endpoint(t, 49.0 + dp, pitch) if dp or t != config else last
            residue = a[0] - first[0] + last[0] - b[0]
            constant = a[1] - first[1] + last[1] - b[1]
            blank = -residue - constant
            out.append(
                dict(
                    name=option,
                    pitch=pitch,
                    centre=dc,
                    park=dp,
                    glassBlank=blank[0],
                    metalBlank=blank[1],
                    glass=blank[0] + b[2][0] - a[2][0],
                    metal=blank[1] + b[2][1] - a[2][1],
                    shaft=max(abs(residue)),
                    chuck=max(abs(constant)),
                    inside=a[3],
                    parked=b[3],
                )
            )
    return out


if __name__ == "__main__":
    import argparse
    import json
    from .cup_files import plain

    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("before", type=Path)
    ap.add_argument("after", type=Path)
    ap.add_argument("--seconds", nargs=2, type=float, default=[0.4, 0.4])
    args = ap.parse_args()
    print(
        json.dumps(
            dict(**pair([args.before, args.after], args.seconds), budget=bound()),
            default=plain,
            allow_nan=False,
        )
    )
