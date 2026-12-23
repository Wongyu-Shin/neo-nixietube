"""Evolution of one buoyant-weight driven alloy drop after lift-off.

This is an exterior-only model: surface mobility is varied between
fixed polar labels and zero shear. There is no contact line. End all
comparisons with liquid still separating the drop and the lower window.
"""

from __future__ import annotations
from dataclasses import asdict, dataclass
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from functools import lru_cache, partial
import argparse
import json
import numpy as np
from .transit_forms import Drop
from .transit_stokes import Tank, stokes
from .orbit_rest import Seat

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web/app/gallium"
BIN = ROOT / "web/public/optics"
LAB = ROOT / "web/public/lab"
RADIUS = {"in": 3.5, "equal": np.sqrt(20 * 14 / np.pi) / 2, "out": np.hypot(7, 10) / 2}


@lru_cache(maxsize=1)
def history():
    info = json.loads((WEB / "orbit-turn.json").read_text())
    raw = np.fromfile(BIN / "turn.bin", dtype="<f4").astype(float)
    return np.array(info["series"]), raw.reshape(len(info["series"]), info["width"], 2)


@dataclass(frozen=True)
class Trial:
    nr: int = 9
    nt: int = 42
    modes: int = 30
    step: float = 0.020
    wall: str = "equal"
    slip: bool = False
    method: int = 2
    start: int = -1
    shape: str = "turn"
    q: int = 4

    @property
    def tank(self):
        return Tank(RADIUS[self.wall])

    def initial(self):
        data, raw = history()
        row = data[self.start]
        if self.shape == "turn":
            start = raw[self.start] / 2
            f = Drop.match(start, self.modes)
            x, z = (start - [0, f.origin]).T
            d = np.hypot(x, z)
            error = np.max(abs(d - f.radial(z / d)[0]))
        elif self.shape == "sphere":
            f = Drop.sphere(row[4] / 2, self.modes)
            error = None
        else:
            raise ValueError("shape")
        return f, row, error


def load_numbers():
    v = Seat().scales()
    return 1.5 * v["load"], v["clock"] / 12


def point(f, bo):
    g = f.loads(bo)
    low, high = f.interval()
    return dict(
        centre=g["centre"],
        origin=f.origin,
        upper=low,
        lower=4.5 - high,
        area=g["area"],
        volume=g["vol"],
        energy=g["energy"],
    )


def march(test, limit=0.045):
    if min(test.step, limit) <= 0 or test.method not in (1, 2):
        raise ValueError("step or method")
    bo, tau = load_numbers()
    tank = test.tank
    f, row, error = test.initial()
    state = point(f, bo)
    if state["upper"] < 0.01:
        raise ValueError("use a resolved initial gap")
    outline = [np.r_[f.origin, f.coefs]]
    states = [state]
    times = [0.0]
    logs = []
    last = None
    past = 0.0
    while state["lower"] > limit and times[-1] < 15:
        nominal = min(test.step, 0.00016 * 1.31 ** min(len(logs), 50))
        dt = nominal / tau
        prediction = f
        prev = None
        alpha = 1.0
        if last is not None and test.method == 2:
            # Variable-step BDF2. Evaluate resistance at the extrapolated
            # interface and linearize the future capillary gradient there.
            alpha = 1 + dt / (dt + past)
            prev = last
            prediction = f.step(dt * prev)
        r = stokes(
            prediction,
            tank,
            test.nr,
            test.nt,
            bo,
            dt / alpha,
            slip=test.slip,
            q=test.q,
            predictor=prev,
        )
        move = r["du"]
        if prev is not None:
            move = (move + (alpha - 1.0) * prev) / alpha
        nextf = f.step(dt * move)
        s = point(nextf, bo)
        saved = state["energy"] - s["energy"]
        if (
            min(s["upper"], s["lower"], saved) <= 0
            or abs(s["volume"] - 2 / 3) > 1.0e-10
        ):
            raise ArithmeticError((test, times[-1], s))
        logs.append(
            dict(
                dt=dt,
                saved=saved,
                dissipated=dt * r["cost"],
                **{k: r[k] for k in ("div", "defect", "interpolation", "monopole")},
            )
        )
        times.append(times[-1] + nominal)
        states.append(s)
        outline.append(np.r_[nextf.origin, nextf.coefs])
        last = move
        past = dt
        f, state = nextf, s
    if state["lower"] > limit:
        raise ArithmeticError(("did not approach", test, state))
    return dict(
        test=asdict(test),
        tau=tau,
        bo=bo,
        radius=tank.radius,
        error=error,
        seed=row[:7],
        times=times,
        states=states,
        logs=logs,
        outline=np.array(outline),
    )


def describe(a):
    stats = a["states"]

    def col(k):
        return np.array([i[k] for i in stats])

    z = col("centre") * 2
    t = np.asarray(a["times"])
    upper, lower = col("upper") * 2, col("lower") * 2
    if np.min(np.diff(z)) <= 0:
        raise ArithmeticError(("reversed centre", a["test"]))

    def cross(values, target):
        # A spherical seed can stretch toward the upper wall while
        # its centre is already descending. Compare the last crossing.
        if not values[0] <= target <= values[-1]:
            raise ValueError((values[[0, -1]], target))
        if values[0] == target and values.min() >= target:
            return 0.0
        i = np.flatnonzero(values < target)[-1]
        return float(np.interp(target, values[i : i + 2], t[i : i + 2]))

    steps = a["logs"]

    def high(k):
        return max(abs(i[k]) for i in steps)

    def total(k):
        return sum(i[k] for i in steps)

    change = np.diff(z) / np.diff(t)
    return dict(
        centre=cross(z, 4.5),
        first=cross(z, 3.0),
        last=cross(z, 6.0),
        close=cross(-lower, -0.10),
        opened=cross(upper, 0.50),
        peak=change.max(),
        early=change[0],
        late=change[-1],
        minGap=lower[-1],
        divergence=high("div"),
        flux=high("monopole"),
        work=high("defect"),
        areaMax=np.max(col("area")) / 2,
        energy=total("dissipated") / total("saved") - 1,
        volume=max(abs(col("volume") * 1.5 - 1)),
        steps=len(steps),
    )


def serial(v):
    return v.tolist() if isinstance(v, np.ndarray) else v.item()


def jobs():
    for tag, args in [
        ("standard", {}),
        ("inner", dict(wall="in")),
        ("outer", dict(wall="out")),
        ("sphere", dict(shape="sphere")),
        ("light", dict(modes=14)),
        ("short", dict(step=0.010)),
        ("half", dict(step=0.005)),
        ("first", dict(method=1)),
        ("coarse", dict(nr=6, nt=30, modes=24)),
        ("dense", dict(nr=12, nt=60, modes=40)),
        ("ref", dict(nr=14, nt=72, modes=48, step=0.010)),
        ("early", dict(nr=12, nt=72, modes=64, start=-7)),
        ("volume", dict(q=5)),
        ("high", dict(modes=36)),
    ]:
        for slip in (False, True):
            yield tag + ("-free" if slip else "-held"), Trial(slip=slip, **args)


def run(pair, folder):
    key, test = pair
    dst = folder / (key + ".json")
    if dst.exists():
        obj = json.loads(dst.read_text())
        if obj["test"] != asdict(test):
            raise ValueError("stale cache " + key)
    else:
        obj = march(test)
        dst.write_text(
            json.dumps(obj, default=serial, separators=(",", ":"), allow_nan=False)
        )
    s = describe(obj)
    print(
        key,
        s["steps"],
        *(
            round(s[x], 7)
            for x in ("centre", "close", "peak", "energy", "divergence", "flux")
        ),
        flush=True,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("names", nargs="*")
    p.add_argument("--jobs", type=int, default=2)
    opt = p.parse_args()
    opt.folder.mkdir(exist_ok=True, parents=True)
    todo = [
        (k, v)
        for k, v in jobs()
        if not opt.names or k.split("-")[0] in opt.names or k in opt.names
    ]
    if not todo:
        raise ValueError("empty study")
    with ProcessPoolExecutor(opt.jobs) as pool:
        list(pool.map(partial(run, folder=opt.folder), todo))
