"""Reversible insertion test inside the original open cup.

Drive frequencies and current phases are inputs to the virtual experiment.
Work in µJ, distances in mm. Time is resolved before extracting two periods.
"""

from dataclasses import dataclass, replace
from math import pi
from pathlib import Path
import json
import sys
import numpy as np
from .basepulse import GRIDS, MAIN, source, setup, Winding
from .patchdrive import advance, summary
from .rockstudy import numbers


@dataclass(frozen=True)
class Case:
    hz: float = 8.20
    offset: float = 10.0
    x: float = 6.0
    a: float = 0.15
    gap: float = 4.0
    grade: str = "fine"
    count: int = 6
    cycles: int = 72
    level: float = 2.0
    loss: float = 0.005
    hold: float = 1.0
    scale: float = 1.0
    clock: int = 1
    theta: float = 0.5
    match: bool = True
    wall: float = 1.0
    peak: float = 3.0
    volts: float = 12.0
    carrier: float = 3750.0
    watts: float = 1.25
    ohm: float = 0.0
    mu: float = 125.0


CORE = Case()
DIAMETERS = (1, 2, 3, 4, 5, 7, 10)
FREQ = (800, 805, 810, 815, 820, 825, 830, 835, 840)


def group(name):
    def at(**kw):
        return replace(CORE, **kw)

    if name == "drive":
        return dict(
            main=CORE, bare=at(hold=0.0), start=at(cycles=24), late=at(cycles=144), clock=at(clock=2)
        )
    if name == "patch":
        return dict(
            one=at(count=1),
            twelve=at(count=12),
            fineStatic=at(level=3.0),
            backward=at(theta=1.0),
            tangent=at(match=False),
            soft=at(scale=1.5),
            hard=at(scale=0.5),
        )
    if name == "diameters":
        return {"size" + str(i): at(a=i / 20) for i in DIAMETERS if i != 3}
    if name == "placement":
        return {"pos" + str(i): at(x=float(i)) for i in (0, 2, 4, 5, 7, -6)}
    if name == "susceptibility":
        return dict(
            hot=at(loss=0.01),
            highLoss=at(loss=0.02),
            grip=at(hold=1.5),
            ease=at(hold=0.5),
            all=at(hold=1.5, wall=1.5),
            weak=at(peak=2.0),
        )
    if name == "geometry":
        return dict(plusHalf=at(gap=4.5), plusOne=at(gap=5.0), outer=at(gap=8.0), toward=at(offset=8.0))
    if name == "sway":
        return {"shift" + str(i): at(x=CORE.x + i * 0.001) for i in (-500, -120, 120, 500)}
    if name == "coarse":
        return {"mid" + str(s): at(grade="mid", hz=s / 100) for s in FREQ}
    if name == "frequency":
        return {"f" + str(s): at(hz=s / 100) for s in FREQ if s != 820}
    if name == "refine":
        return {"high" + str(s): at(grade="high", hz=s / 100, level=3.0, count=8) for s in FREQ[3:6]}
    if name == "other":
        return dict(
            earlyCoarse=at(grade="mid", cycles=48, hz=8.15),
            highThin=at(grade="high", hz=8.20, a=0.1),
            coarse=at(grade="rough"),
        )

    def deep(**kw):
        return replace(at(gap=8.0, peak=5.0, volts=20.0), **kw)

    if name == "deep":
        return {"deep" + str(h): deep(hz=h / 100) for h in FREQ}
    if name == "highdeep":
        return {
            "hd" + str(h): deep(hz=h / 100, grade="high", level=3.0, count=8) for h in (815, 820, 825)
        }
    if name == "compete":
        return dict(
            hotter=deep(loss=0.01),
            reserve=deep(watts=1.0),
            resist=deep(ohm=0.1),
            under=deep(peak=4.0),
            medium=deep(peak=4.0, volts=16.0),
            warm=deep(hz=8.25, watts=1.0, ohm=0.05, loss=0.01),
            permeability=deep(mu=50.0),
            clinging=deep(hold=1.5),
            longer=deep(cycles=144),
            halfStep=deep(clock=2),
        )
    if name == "far":
        return {"outer" + str(s): at(hz=s / 100, gap=8.0) for s in FREQ if s != 820}
    if name in ("space9", "space10", "space11", "space12"):
        g = int(name[5:])
        return {
            name + "f" + str(h): deep(hz=h / 100, gap=float(g)) for h in (815, 820, 825, 830, 835, 840)
        }
    raise KeyError(name)


GROUPS = (
    "drive",
    "patch",
    "diameters",
    "placement",
    "susceptibility",
    "geometry",
    "coarse",
    "frequency",
    "refine",
    "other",
    "far",
    "sway",
    "deep",
    "highdeep",
    "compete",
    "space9",
    "space10",
    "space11",
    "space12",
)


def report(path, name):
    desk = path / "stem"
    desk.mkdir(exist_ok=True, parents=True)
    out = {}
    prev = None
    for key, c in group(name).items():
        now = c.grade, c.gap, c.offset, c.mu
        if now != prev:
            q = None
            mesh, flags = GRIDS[c.grade]
            q = setup(path, "glass", mesh, Winding(gap=c.gap, shift=c.offset, mu=c.mu), **flags)
            prev = now
        C, m = source(
            q,
            replace(
                MAIN,
                speed=c.hz,
                peak=c.peak,
                loss=c.loss,
                cycles=c.cycles,
                volts=c.volts,
                carrier=c.carrier,
                extra=c.ohm,
                watts=c.watts,
            ),
        )
        p = q.mesh[-1] * c.clock
        t = advance(
            path,
            q,
            C,
            c.hz,
            c.cycles,
            p,
            x=c.x,
            a=c.a,
            loss=c.loss,
            wall=c.wall,
            factor=c.hold,
            stiff=c.scale,
            count=c.count,
            level=c.level,
            theta=c.theta,
            match=c.match,
        )
        result = summary(q, t, p)
        assert result["error"] < 1.0e-5
        op = {
            k: m[k]
            for k in ("copper", "pool", "total", "boundV", "boundA", "rms", "hinge", "peakZ", "flux")
        }
        z = 2 * p
        hz = c.hz
        arc = t["d"][-z:] * 1000
        dates = (np.arange(p * c.cycles - z, p * c.cycles) + 1) / (p * hz)
        wall = q.trace(t["h"][-z:])
        desc = dict(**vars(c), p=p, **op, **{k: v for k, v in result.items() if k not in vars(c)})
        desc["lower"] = t["m"].lower
        desc["height"] = t["m"].rest @ t["m"].ins / (pi * c.a)
        desc["reference"] = float(np.mean(np.ptp(arc.reshape(2, p, -1), axis=1).min(0)))
        if key == "bare":
            desc["line"] = desc["area"] = desc["minimum"] = desc["maximum"] = None
        out[key] = numbers(desc)
        if name in ("deep", "highdeep", "compete", "space9", "space10", "space11", "space12") or key in (
            "main",
            "clock",
            "high820",
            "f815",
            "high815",
            "mid815",
            "outer",
            "toward",
            "size2",
            "size5",
            "grip",
            "hot",
            "weak",
            "plusHalf",
            "late",
            "outer835",
            "outer830",
            "outer825",
            "outer840",
        ):
            force = t["y"][-z:, q.n :]
            np.savez(
                desk / (key + ".npz"),
                time=dates,
                line=arc,
                angular=force / t["f"],
                atwall=wall,
                lifted=t["z"][-z:] * 1000,
                step=t["s"][-z:],
                sample=t["mode"].T @ t["m"].rest,
                raw=force,
            )
        if key in ("main", "deep820", "space9f820", "outer835"):
            file = "state.npz" if key == "main" else f"state-{key}.npz"
            np.savez(desk / file, h=t["h"][-z:], modes=q.modes, freq=q.freq, x=q.x)
        print(
            key,
            *np.round(
                [
                    v or 0
                    for v in [desc["line"], desc["area"], desc["drift"], desc["pin"], desc["error"]]
                ],
                8,
            ),
            flush=True,
        )
    (desk / (name + ".json")).write_text(json.dumps(out, allow_nan=False))


def publish(path, groups=GROUPS):
    for k in groups:
        report(path, k)


if __name__ == "__main__":
    publish(Path(sys.argv[1]), sys.argv[2:] or GROUPS)
