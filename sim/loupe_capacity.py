"""Rebuild the diaphragm and oxygen comparison data for /gallium/loupe."""

from dataclasses import replace
from itertools import product
import json
import numpy as np

from .loupe_seal import SEATS, AIR, BASE, VM, conduit, load_case
from .loupe_breath import Path, bottle, trace
from .transit_run import WEB
from .loupe_grid import save

DAYS = (0, 1, 7, 30, 90, 180, 365)
SEEN = [
    ("air", True, 0.0, 1.0 - AIR, AIR * 1.0e6, 0.0, 0.0),
    ("dry", False, 0.0, 0.0, 10.0, 0.0, 0.0),
    ("nitrogen", False, 0.0, 1.0, 10.0, 0.0, 0.0),
    ("outside", False, 0.0, 1.0, 10.0, 1.0, 0.0),
    ("bond", False, 0.0, 1.0, 10.0, 0.0, 1.0),
    ("oil", False, 0.1, 0.9, 10.0, 0.0, 0.0),
    ("saturated", False, 1.0, 1.0 - AIR, 10.0, 0.0, 0.0),
    ("closed", False, 0.0, 1.0 - AIR, AIR * 1.0e6, 0.0, 0.0),
]


def numbers(d):
    return {
        k: float("%.7g" % v) if isinstance(v, (float, np.floating)) else v
        for k, v in d.items()
    }


def mechanics():
    main = []
    tests = []
    profiles = []
    samples = []
    for s in SEATS:
        print(s.label, flush=True)
        for t in range(18, 31):
            d = load_case(s, t)
            v = d.pop("profile")
            main.append(d)
            p = [*np.arange(0, len(v), 3)]
            profiles.append(
                [[round(float(x), 5), round(float(y) * 1000, 4)] for x, y in v[p]]
            )
            samples.append(
                numbers(
                    {
                        k: d[k]
                        for k in "kind T oil total gas pressure absolute wall vm initial high low".split()
                    }
                )
            )
        for t in [18, 25, 30]:
            for n, m in [(10, 2), (18, 4), (26, 6)]:
                d = load_case(s, t, n, m)
                d.pop("profile")
                tests.append(dict(case="degree", modes=n, m=m, fill=0.0, **d))
            for delta in [-10.0, -5.0, 5.0, 10.0]:
                d = load_case(s, t, fill=delta)
                d.pop("profile")
                tests.append(dict(case="fill", modes=18, m=4, fill=delta, **d))
            for stress in [0.0, 25.0, 50.0] if s.label == "steel" else [0.4, 1.5, 2.5]:
                aux = replace(s, film=replace(s.film, initial=stress))
                d = load_case(aux, t)
                d.pop("profile")
                tests.append(dict(case="tension", modes=18, m=4, fill=0.0, **d))
            for nu in [0.25, 0.35] if s.label == "steel" else [0.35, 0.49]:
                aux = replace(s, film=replace(s.film, nu=nu))
                d = load_case(aux, t)
                d.pop("profile")
                tests.append(dict(case=f"nu-{nu}", modes=18, m=4, fill=0.0, **d))
            for alloy in [0.0, 0.0002]:
                d = load_case(s, t, alloy=alloy)
                d.pop("profile")
                tests.append(dict(case=f"alloy-{alloy}", modes=18, m=4, fill=0.0, **d))
    save("film", main)
    save("stress", tests)
    return dict(plates=samples, profile=profiles)


def cases():
    rows = []
    samples = []
    for s in SEATS:
        for key, air, sat, n2, ppm, leak, edge in SEEN:
            for amp in (0.0, 5.0):
                n = 96 if s.turns else 24
                p = Path(
                    s,
                    exposure=air,
                    leak=leak,
                    direct=edge,
                    amplitude=amp,
                    cells=n,
                    stages=96,
                )
                sample = dict(kind=s.label, key=key, T=amp)
                for absorb in (False, True):
                    vector = []
                    for t in DAYS:
                        d = bottle(p, t, sat, n2, ppm, absorb)
                        params = dict(
                            kind=s.label,
                            key=key,
                            amp=amp,
                            sink=int(absorb),
                            days=t,
                            r=p.r,
                            length=p.length,
                            cells=n,
                            sat=sat,
                            n2=n2,
                            ppm=ppm,
                            exposed=int(air),
                            leak=leak,
                            bypass=edge,
                        )
                        rows.append(dict(**params, **d))
                        if absorb:
                            vector.append(numbers(dict(c=d["capture"]))["c"])
                        else:
                            vector.append(
                                numbers(
                                    dict(
                                        o=d["stored"],
                                        v=d["pressure"],
                                        g=d["saturation"],
                                        b=d["reserve"] + d["neck"],
                                    )
                                )
                            )
                    sample["sink" if absorb else "idle"] = vector
                samples.append(sample)
        print(s.label, len(rows), flush=True)
    save("bottle", rows)
    assert max(r["mass"] for r in rows) < 1e-4
    return dict(days=DAYS, wet=samples)


def channel(p):
    # The initial release is not resolved with the same accuracy as the
    # day-30 bond comparison. The mesh table reports both.
    t = trace(p, 30.0)
    tube, ends = conduit(radius=p.r, length=p.length)
    return dict(
        R=p.r,
        L=p.length,
        turns=p.turns,
        n=p.cells,
        k=p.stages,
        amp=p.amplitude,
        D=p.diffusion,
        access=int(p.access),
        taylor=int(p.taylor),
        factor=p.area_scale,
        oil=p.port,
        first=trace(p, 1.0, sink=True)["capture"],
        at30=t["stored"],
        at365=trace(p, 365.0)["stored"],
        net30=t["net"],
        error30=t["error"],
        tube=tube,
        ends=ends,
        rate=p.flow_k,
    )


def lengths():
    rows = []
    series = []
    for turns, r, amp in product(
        range(4), (0.15, 0.25, 0.30, 0.4, 0.5, 0.6, 0.75), (0.0, 5.0)
    ):
        p = Path(
            SEATS[1],
            r,
            exposure=True,
            turns=turns,
            cells=24 + 32 * turns,
            stages=96,
            amplitude=amp,
        )
        d = channel(p)
        rows.append(d)
        series.append(
            numbers({k: d[k] for k in "R L turns amp oil at30 at365 tube ends".split()})
        )
        if r == 0.6:
            print(turns, amp, d["at30"], flush=True)
    save("coils", rows)
    rows = []
    for turns, amp in product([0, 2], [0.0, 5.0]):
        p = Path(
            SEATS[1],
            exposure=True,
            turns=turns,
            cells=(96 if turns else 24),
            stages=96,
            amplitude=amp,
        )
        for n in [12, 24, 48, 96, 144]:
            rows.append(channel(replace(p, cells=n, stages=2 * n)))
        for k in [16, 48, 96, 192]:
            rows.append(channel(replace(p, stages=k)))
        for v in [0.5, 1.0, 4.0]:
            rows.append(channel(replace(p, diffusion=v)))
        for v in [0.01, 0.1, 10.0]:
            rows.append(channel(replace(p, area_scale=v)))
        for opts in [
            dict(taylor=True),
            dict(access=True),
            dict(taylor=True, access=True),
        ]:
            rows.append(channel(replace(p, **opts)))
        print(turns, amp, "done", flush=True)
    save("mix", rows)
    return dict(coils=series)


def leak_limit():
    from scipy.optimize import brentq

    p = Path(SEATS[-1], exposure=True, cells=96, stages=96, amplitude=5.0)
    q = replace(p, exposure=False)
    goal = BASE * 0.28 * AIR / VM * 0.05
    rows = []
    for key, a in [("air", p), ("sealed", q)]:
        initial = trace(a, 30.0)["stored"]
        cap = trace(a, 30.0, 1.0)["stored"]
        wet = (goal - initial) / (cap - initial)
        for sat in [0.0, 0.01, 0.02, 0.03, 0.04, 0.05]:

            def target(direct):
                return trace(replace(a, direct=direct), 30.0, sat)["stored"] - goal

            value = brentq(target, 0.0, 10.0) if target(0) < 0 else 0.0
            rows.append(
                dict(
                    head=key,
                    sat=sat,
                    initial=initial,
                    goal=goal,
                    atZero=target(0) + goal,
                    feasible=int(target(0) < 0),
                    maxLeak=value,
                    wetLimit=wet,
                )
            )
        print(key, rows[-6], flush=True)
    save("limits", rows)
    return dict(limits=[numbers(d) for d in rows])


def main():
    table = {**mechanics(), **cases(), **lengths(), **leak_limit()}
    dest = WEB / "loupe-seal.json"
    dest.write_text(
        json.dumps(table, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        + "\n"
    )


if __name__ == "__main__":
    main()
