"""Horizontal focusing and radiance budget for a red LED diagnostic.

Numbers are conditional design comparisons, not an absolute limit on any
specific die or a guarantee that off-the-shelf optics can fill this beam.
"""

from __future__ import annotations
from dataclasses import replace
from functools import lru_cache
import json
import numpy as np
from scipy.ndimage import minimum_filter1d, maximum_filter1d
from .glass_edge import led, shot, N
from .glass_phase import launch, normalized, skin
from .glass_hull import continuous, limits, match
from .pulse_report import write
from .feedback_report import csvfile
from .glass_report import motion, ANGLES, RADIUS, split, bendtest
from .distribution import WEB


def budget(o, wet, dry, exposure, loss=0.5, gain=1.2):
    # W/(mm² sr) for a representative 1 mm² die with cos^m intensity.
    m = np.log(0.5) / np.log(np.cos(np.deg2rad(40)))
    L0 = 0.92 * (m + 1) / (2 * np.pi)
    # Position and angular Gaussian integrals. Directions are prescribed in
    # a glass of reference index N; the n² factor maps back to air.
    area = o.t * o.width * np.sqrt(2 * np.pi)
    cone = 2 * np.pi * np.deg2rad(o.fan) * np.deg2rad(o.sigma)
    G = N**2 * np.sin(np.deg2rad(o.theta)) ** 2 * area * cone
    # Split equally between the Q and U pair after the launch polarizer.
    aimed = G * L0 * 0.5
    energy = 6.62607015e-34 * 299792458 / (625e-9)
    electrons = aimed * loss * exposure * 1e-6 * 0.4 / (2 * energy)
    shot_noise = 3 * np.sqrt((1 / wet + gain**2 / dry) / electrons)
    return dict(G=G, aimed=aimed * 1e6, uw=wet * aimed * loss * 1e6, shot=shot_noise)


@lru_cache(maxsize=1)
def electrical():
    rows = json.loads((WEB / "rim-board-variation.json").read_text())["cases"]
    data = np.array(
        json.loads((WEB / "rim-board-integral.json").read_text())["square_um"]
    )
    indices = [i for i, z in enumerate(rows) if z["gap"] <= 0.02000001]
    x = np.array([rows[i]["alpha"] for i in indices])
    y = np.array(
        [
            rows[i]["prior"] * 30 + rows[i]["other"] * 6 + rows[i]["pattern"] * 0.003
            for i in indices
        ]
    )
    prior = y[:, None] + y + np.abs(x[:, None] - x) * 0.25
    denominator = 2 + np.abs(x[:, None]) + np.abs(x)
    return data[indices], prior, denominator


def assess(boxes, z, error, exposure, angles=ANGLES, speed=200.0, lag=0.0):
    n = 2 * int(np.ceil(exposure * speed / 500)) + 1
    a = minimum_filter1d(boxes[:, 0], n, axis=1, mode="nearest")
    b = maximum_filter1d(boxes[:, 1], n, axis=1, mode="nearest")
    limits = np.stack((a, b), axis=1)
    ranges = []
    for row in z:
        mask = match(limits, angles, [row["q"], row["u"]], error)
        i = np.flatnonzero(mask)
        if not i.size:
            raise ArithmeticError("no interval")
        ranges.append([i[0], i[-1] + 1])
    ranges = np.array(ranges)
    if np.min(ranges) < n // 2 or np.max(ranges) > len(RADIUS) - 1 - n // 2:
        return None
    low, high = (RADIUS[ranges] * 1000).T
    high = np.minimum.accumulate(high[::-1])[::-1]
    low = np.maximum.accumulate(low)
    delta = np.floor(np.maximum(0.0, low - high[0])).astype(int)
    if np.any(low > high) or delta.max() > 180 or delta[0]:
        raise ArithmeticError("non-monotone history")
    d, cap, denominator = electrical()
    ages = np.array([u["age"] for u in z])
    signal = 6e-6 * np.diff(d[:, delta]) @ np.exp(-(ages[1:] + lag) / 100.0)
    return dict(
        span=high[0] - low[0],
        min25=delta[ages <= 25][-1],
        min100=delta[ages <= 100][-1],
        min300=delta[-1],
        allowed=np.min((signal - cap) / denominator),
    )


def design(**kwargs):
    o = led(2.5, 7.15, width=0.019, x=4.706, sigma=0.35)
    return replace(o, **kwargs)


def axis(deg=20.0):
    a = np.deg2rad(2 * deg)
    return np.array([np.cos(a), np.sin(a)])


def port(s):
    return dict(
        dry=s.sample()[0],
        access=s.pair.ray.access,
        clear=s.pair.ray.clear,
        limit=s.limit,
    )


def project(z, w):
    return w[0] * z["q"] + w[1] * z["u"]


def bank(o, power=17, seed=491):
    a = launch(shot(o, power, seed, True))
    b = launch(shot(replace(o, x=5.0), power, seed, True))
    return a, b


def readings(s):
    return motion(s, False, 5.0, [1.0, 2.0, 5.0, 10.0, 20.0, 25.0])


def bounds(s, edges, oxide, angles):
    q = continuous(s, RADIUS, edges, oxide)
    if q.dry[0] + np.minimum(0.0, q.changes[0].min(axis=0)).sum() <= 0:
        raise ArithmeticError("vanishing denominator")
    result = []
    for angle in angles:
        w = axis(angle)
        b = limits(q, w)
        result.append(
            dict(
                angle=angle,
                lo=np.floor(b[0] * 1e6 - 1e-4).astype(int),
                hi=np.ceil(b[1] * 1e6 + 1e-4).astype(int),
            )
        )
    return result


def worst_readout(frames, o, reference, tau, eta, gain=1.2):
    # Counts at the dimmest sample, then a two-sided union bound for
    # independent Bernoulli routing conditional on the detected counts.
    power = min(z["through"] for z in frames)
    spec = budget(o, power, reference, frames[0]["exposure"], tau, gain)
    hc = 6.62607015e-34 * 299792458
    scale = (
        spec["aimed"] * 1e-6 * tau * eta * 625e-9 / hc * frames[0]["exposure"] * 1e-6
    )
    a, b = np.floor([scale * power, scale * reference])
    stat = np.sqrt(2 * np.log(2 * len(frames) / 0.05) * (1 / a + gain * gain / b))
    return dict(photons=a, ref_photons=b, stat=stat, e=stat + 0.0005)


def screen(o, s, t, sets, frames):
    L = []
    calibration = t.sample()[0]
    for key, profiles in sets.items():
        for b in profiles:
            w = axis(b["angle"])
            boxes = np.array([[b["lo"], b["hi"]]])
            for step, exposure in [(5.0, 5.0), (10.0, 5.0), (25.0, 5.0), (25.0, 10.0)]:
                z = [
                    r
                    for r in frames
                    if r["age"] % step == 0 and r["exposure"] == exposure
                ]
                for tau, eta in [(0.5, 0.4), (0.6, 0.70), (0.8, 0.70)]:
                    req = worst_readout(z, o, calibration, tau, eta)
                    for factor in (1, 2):
                        a = assess(
                            boxes, z, req["e"] * factor, exposure, w[None] * 10000
                        )
                        if a is None:
                            a = dict(
                                span=None,
                                min25=None,
                                min100=None,
                                min300=None,
                                allowed=None,
                            )
                        L.append(
                            dict(
                                key=key,
                                angle=b["angle"],
                                step=step,
                                exposure=exposure,
                                trans=tau,
                                eta=eta,
                                factor=factor,
                                **req,
                                **a,
                            )
                        )
    return L


def level(o, power):
    a = launch(shot(o, power, vector=True))
    b = split(a)
    c = split(a, 4.7)
    P = budget(o, b[0], a.sample()[0], 10.0, 1.0)
    return dict(
        x=o.x,
        focus=o.focus,
        fan=o.fan,
        sigma=o.sigma,
        width=o.width * 1e3,
        **port(a),
        wet=b[0],
        u=normalized(b)[1],
        delta=normalized(b)[1] - normalized(c)[1],
        G=P["G"],
        uw=P["uw"],
    )


def focus():
    rows = []
    for fan in (0.15, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0):
        rows.append(level(led(fan, 0.0), 16))
    for fan in (
        0.15,
        0.25,
        0.5,
        0.75,
        1.0,
        1.25,
        1.5,
        1.75,
        2.0,
        2.25,
        2.5,
        2.75,
        3.0,
        3.25,
        3.5,
        3.75,
        4.0,
    ):
        rows.append(level(led(fan, 7.15), 16))
    for f in np.arange(6.6, 7.71, 0.05):
        rows.append(level(led(3.0, float(round(f, 2))), 16))
    return rows


def stress(mount):
    out = bendtest(mount, source=design())
    w = axis()
    for j, z in enumerate(out):
        change = w @ np.array([z["totalQ"], z["totalU"]])
        dry = w @ np.array([z["refQ"], z["refU"]])
        if not j:
            k = change / dry
        z.update(m=change, ref=dry, gain_m=k, left=change - k * dry)
    return out


def variation(o, reference, main_spot):
    out = []
    w = axis()
    pairs = [
        ("beam", "x", 0.001),
        ("focus", "focus", 0.10),
        ("elevation", "theta", 0.03),
        ("width", "width", 0.001),
        ("fan", "fan", 0.10),
        ("t", "t", 0.001),
    ]

    coordinate = np.arange(4.675, 4.7441, 0.0005)
    order = np.argsort(main_spot.first)

    def cumulative(g):
        c = main_spot.change(skin(g))[:3, order]
        return np.pad(c.cumsum(axis=1), ((0, 0), (1, 0)))

    a, b = cumulative(0.0), cumulative(3.0)
    i, j = np.searchsorted(
        main_spot.first[order], [coordinate - 0.05, coordinate], side="right"
    )
    table = w @ normalized(
        main_spot.dry[:3].sum(axis=1)[:, None] + a[:, i] + b[:, j] - b[:, i]
    )
    if np.any(np.diff(table) > 1e-10):
        raise ArithmeticError("nonmonotone reference")
    baseline = np.array([project(row, w) for row in reference])

    def invert(y):
        if y.max() > table.max() or y.min() < table.min():
            raise ArithmeticError("curve end")
        return 1e3 * np.interp(y, table[::-1], coordinate[::-1])

    nominal = invert(baseline)

    def drift(err):
        q = invert(baseline + err) - nominal
        return [max(abs(q)), max(abs(q - q[0])), q[-1] - q[0]]

    residuals = []

    def profile(z, source, parameter="", delta=0.0):
        s, t = bank(source, 17)
        main = [v for v in motion(s, False, 5.0, [5.0])]
        dry = normalized(t.sample())[:2]
        a = axis(20.0 + delta)
        b = axis()
        # Include two analyzer offsets (same sign), reference corrected
        # with the gain for a clamped plate. All changes are residuals.
        y = np.array([project(r, a) - project(v, b) for r, v in zip(main, reference)])
        companion = a @ dry - w @ target
        res = y - 1.07 * companion
        if z == "beam":
            residuals.append(res)
        out.append(
            dict(
                key=z,
                value=delta if z == "rotation" else getattr(source, parameter),
                bias=drift(res),
                peak=max(abs(res)),
                first=res[0],
                last=res[-1],
                raw=max(abs(y)),
                common=companion,
            )
        )

    target = normalized(bank(o, 17)[1].sample())[:2]
    for label, key, step in pairs:
        for sign in (-1.0, 1.0):
            profile(label, replace(o, **{key: getattr(o, key) + step * sign}), key)
    for angle in (-0.05, 0.05):
        profile("rotation", o, delta=angle)
    for j, name in enumerate(["toward", "away"]):
        y = np.where(
            np.arange(len(baseline)) <= len(baseline) // 2,
            residuals[j],
            residuals[1 - j],
        )
        out.append(
            dict(
                key=name,
                value=2.0,
                bias=drift(y),
                peak=max(abs(y)),
                first=y[0],
                last=y[-1],
                raw=max(abs(y)),
                common=0.0,
            )
        )
    return out


def compare(config):
    o, n, seed = config
    a, b = bank(o, n, seed)
    result = bounds(a, (0.0, 1.5, 3.0), (3.0, 3.0), [20.0])
    rows = screen(o, a, b, {"near": result}, readings(a))
    return [
        dict(power=n, seed=seed, width=o.width * 1000, x=o.x, **z)
        for z in rows
        if z["step"] == 5.0
    ]


def main(jobs):
    from multiprocessing import get_context

    o = design()
    tasks = [(o, n, seed) for n in (16, 17, 18) for seed in (491, 19, 8170)]
    tasks += [
        (design(width=w, x=x), 16, 491)
        for w in [0.012, 0.016, 0.019, 0.023, 0.03, 0.05]
        for x in [4.701, 4.706, 4.711]
    ]
    with get_context("spawn").Pool(jobs) as pool:
        bending = pool.map_async(stress, ["clamp", "slip"])
        extra = pool.map_async(compare, tasks)
        a, b = bank(o, 17)
        settings = {
            "near": bounds(a, (0.0, 1.5, 3.0), (3.0, 3.0), range(17, 23)),
            "skin": bounds(a, (0.0, 1.5, 3.0), (2.0, 4.0), [20]),
            "five": bounds(a, (0.0, 1.5, 3.0, 5.0), (3.0, 3.0), [20]),
            "wide": bounds(a, (0.0, 3.0, 6.0, 10.0), (3.0, 3.0), [20]),
        }
        beams = focus()
        frames = readings(a)
        errors = variation(o, [v for v in frames if v["exposure"] == 5], a)
        score = screen(o, a, b, settings, frames)
        bent = [m for row in bending.get() for m in row]
        audit = [m for row in extra.get() for m in row]
    csvfile("edge-focus", beams)
    csvfile("edge-tilt", errors)
    csvfile("edge-fast", frames)
    csvfile("edge-options", score)
    csvfile("edge-list", audit)
    csvfile("edge-stress", bent)
    spec = budget(o, min(r["through"] for r in frames), b.sample()[0], 5.0, 1.0)
    v, k = np.unique(a.pair.total, return_counts=True)
    write(
        "edge-light",
        dict(
            config=dict(
                x=o.x,
                sigma=o.sigma,
                width=o.width * 1000,
                focus=o.focus,
                fan=o.fan,
                power=17,
            ),
            rays=port(a),
            reference=port(b),
            hits=[list(x) for x in zip(v, k)],
            bands=settings,
            beams=beams,
            frames=frames,
            errors=errors,
            bent=bent,
            check=[z for z in score if z["step"] == 5 and z["angle"] == 20],
            replay=[
                z
                for z in audit
                if z["width"] == 19
                and z["x"] == 4.706
                and z["factor"] == 2
                and z["trans"] == 0.6
            ][:9],
            spec=spec,
        ),
    )
    print("beam", len(a.first), len(score), len(audit))


if __name__ == "__main__":
    import argparse

    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--jobs", type=int, default=2)
    main(cli.parse_args().jobs)
