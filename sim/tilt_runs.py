"""Fixed-input controls for the signed-charge IPS proposal. No measured traces."""

import argparse
import csv
import json
from dataclasses import asdict, dataclass, replace
from multiprocessing import get_context
from pathlib import Path
from itertools import product
import numpy as np

from .tilt_static import Cell
from .tilt_cell import Section
from .tilt_light import Camera, sequence

WEB = Path(__file__).resolve().parents[1] / "web"
APP = WEB / "app/gallium/tilt"
LAB = WEB / "public/lab"


def write(name, rows):
    LAB.mkdir(parents=True, exist_ok=True)
    with (LAB / f"metal-tilt-{name}.csv").open("w", newline="") as f:
        out = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        out.writeheader()
        out.writerows(rows)


def store(name, record):
    APP.mkdir(parents=True, exist_ok=True)
    (APP / f"{name}.json").write_text(
        json.dumps(record, allow_nan=False, separators=(",", ":")) + "\n"
    )


@dataclass(frozen=True)
class Trial:
    # Practical units here only. The differential operators use SI.
    q: float = 10.0  # uC/m^2, mean or peak
    front: float = 100.0  # um
    pitch: float = 200.0
    cell: float = 10.0
    tilt: float = 2.0  # degrees from horizontal
    ions: float = 1.0  # concentration factor, mobilities held fixed
    flex: float = 0.0  # pC/m, net coefficient in our polarization convention
    speed: float = 10.0  # mm/s. -1 = exposed immediately, 0 = calibration plate
    length: float = 0.0  # um. -1 = ideal isolated plane
    volts: float = 0.0  # voltage of reference plate
    bias: float = 5.0
    start: float = 0.0  # ms
    stop: float = 100.0
    repeat: int = 1  # one sinusoid over N pairs, 1 = uniform
    phase: float = 0.0
    offset: float = 0.0
    nx: int = 64
    nz: int = 36
    dt: float = 125.0  # us
    film: float = 50.0  # nm
    end: int = 16  # ms

    def build(self):
        c = Cell()
        c = c.resized(
            front=self.front * 1e-6,
            pitch=self.pitch * 1e-6,
            d=self.cell * 1e-6,
            pretilt=np.deg2rad(self.tilt),
            conc=c.conc * self.ions,
            sigx=c.sigx * self.ions,
            sigz=c.sigz * self.ions,
            flex=self.flex * 1e-12,
            bias=self.bias,
        )
        g = Section(
            c,
            self.nx,
            self.nz,
            self.film * 1e-9,
            periods=self.repeat,
            return_length=np.inf if self.length < 0 else self.length * 1e-6,
        )
        w = 2 * np.pi / (self.repeat * c.pitch)
        charge = (
            self.q
            if self.repeat == 1
            else self.q * np.cos(w * g.x + np.deg2rad(self.phase))
        )
        return g, 1e-6 * (charge + self.offset)

    def run(self, g, q, times, cam=Camera(), orders=(5, 3)):
        return sequence(
            g,
            np.asarray(times) * 1e-3,
            charge=q,
            speed=None if self.speed < 0 else self.speed * 0.001,
            plate=self.volts,
            start=self.start * 0.001,
            stop=self.stop * 0.001,
            dt=self.dt * 1e-6,
            cam=cam,
            orders=orders,
        )


REF = Trial()


def seconds(p):
    return [
        x for x in [*range(17), 18, 20, 24, 28, 32, 40, 50, 60, 80, 100] if x <= p.end
    ]


def integrate(t, arr, lo=6, hi=14):
    t = np.asarray(t)
    k = (t >= lo) & (t <= hi)
    if not (k.any() and min(t[k]) == lo and max(t[k]) == hi):
        raise ValueError("Missing exposure endpoints.")
    return np.trapezoid(np.asarray(arr)[k], t[k], axis=0) / (hi - lo)


def run(p):
    g, q = p.build()
    t = seconds(p)
    data, errors = [], []
    for f in p.run(g, q, t):
        h = f["theta"]
        a = f["ions"]
        pair = f["pair"].reshape(-1, 2)
        errors.append(max(abs(g.inventory(a) - 1)))
        data.append(
            dict(
                ms=round(f["time"] * 1e3),
                left=pair[:, 0].tolist(),
                right=pair[:, 1].tolist(),
                spread=np.rad2deg(abs(h - g.c.pretilt).max()),
                low=a.min(),
                high=a.max(),
            )
        )
    L = integrate(t, [r["left"] for r in data])
    R = integrate(t, [r["right"] for r in data])
    return dict(
        trial=asdict(p),
        error=max(errors),
        frames=data,
        left=L.tolist(),
        right=R.tolist(),
    )


def map_order(fn, todo, jobs):
    if jobs <= 1:
        return list(map(fn, todo))
    with get_context("spawn").Pool(jobs) as pool:
        return pool.map(fn, todo, chunksize=1)


def survey():
    todo = {}
    for speed, length in product([-1, 1, 10, 100], [0, 50, 250, 1000, -1]):
        todo[f"lift/{speed}/{length}"] = Trial(speed=speed, length=length, end=40)
    for ions in [0, 0.1, 0.3, 1, 3, 10]:
        for q in [0, 1, 3, 10, 20, 30, 50, -10]:
            todo[f"ions/{ions}/{q}"] = Trial(
                q=q, ions=ions, dt=50 if ions == 10 else 125
            )
    for q, flex in product([0, 0.1, 1, 10, -1, -10], [-10, 0, 10]):
        todo[f"flex/{flex}/{q}"] = Trial(q=q, flex=flex)
    for start in [-10, 0, 1, 2, 4, 8]:
        for s in [1, 10, 100, -1]:
            todo[f"time/{s}/{start}"] = Trial(start=start, speed=s)
    for volts in [-5, -3, -1, 0, 1, 3, 5]:
        todo[f"plate/{volts}"] = Trial(speed=0, q=0, volts=volts)
    for v in [-5, 0, 1, 3, 5]:
        todo[f"bias/{v}"] = Trial(bias=v)
    for front in [100, 170, 300, 700]:
        for repeat in [3, 5, 10]:
            todo[f"map/{front}/{repeat}"] = Trial(
                repeat=repeat, front=front, length=-1, nx=48, nz=28
            )
    for phase in [0, 45, 90, 135]:
        todo[f"alias/{phase}"] = Trial(phase=phase, repeat=2, length=-1, nx=48, nz=28)
    for label, changes in [
        ("opposite", dict(q=-10)),
        ("zero", dict(q=0)),
        ("tenth", dict(q=1)),
        ("fixed", dict(length=0)),
        ("finite", dict(length=250)),
        ("half", dict(q=5)),
        ("shift", dict(phase=57)),
        ("offset", dict(offset=10)),
        ("fine", dict(nx=80, nz=44, dt=62.5)),
        ("flat", dict(tilt=0)),
        ("flex", dict(flex=10)),
        ("wide", dict(offset=10, length=50)),
        ("early", dict(start=2)),
        ("late", dict(start=8)),
        ("slow", dict(speed=1)),
        ("fast", dict(speed=100)),
        ("nopilot", dict(bias=0)),
        ("reversed", dict(bias=-5)),
    ]:
        todo["wave/" + label] = replace(todo["map/100/5"], **changes)
    for n, m, dt in [
        (32, 20, 250),
        (48, 28, 125),
        (64, 36, 125),
        (96, 48, 125),
        (128, 64, 125),
        (64, 36, 250),
        (64, 36, 62.5),
        (64, 36, 31.25),
        (128, 64, 62.5),
        (160, 80, 62.5),
    ]:
        todo[f"mesh/{n}/{m}/{dt}"] = Trial(nx=n, nz=m, dt=dt)
    return todo


def save(todo, results):
    data = dict(zip(dict.fromkeys(todo.values()), results))
    compact = {}
    summary = []
    trace = []
    for key, p in todo.items():
        result = data[p]
        left = np.array(result["left"])
        right = np.array(result["right"])
        s = (left - right) * 50
        # Pair centres relative to the first electrode. Do not infer
        # both phase components at the two-pair Nyquist limit.
        w = (np.arange(p.repeat) + 0.5) * (2 * np.pi / p.repeat) + np.deg2rad(p.phase)
        if p.repeat >= 3:
            z = 2 * np.mean(s * np.exp(-1j * w))
        elif p.repeat == 2:
            z = complex(float(s[0]))
        else:
            z = complex(s.mean())
        record = dict(
            key=key,
            **asdict(p),
            mean=s.mean(),
            cos=z.real,
            sin=-z.imag,
            amp=abs(z),
            spread=max(f["spread"] for f in result["frames"]),
            low=min(f["low"] for f in result["frames"]),
            high=max(f["high"] for f in result["frames"]),
            conserve=result["error"],
        )
        summary.append(record)
        lines = []
        for f in result["frames"]:
            t = f["ms"]
            a, b = np.asarray(f["left"]), np.asarray(f["right"])
            lines.append([t, *np.round((a - b) * 50, 6).tolist()])
            for i in range(p.repeat):
                trace.append(
                    dict(
                        key=key,
                        ms=t,
                        i=i,
                        x=(i + 0.5) * p.pitch,
                        left=a[i],
                        right=b[i],
                        half_pp=(a[i] - b[i]) * 50,
                        max_deg=f["spread"],
                        min_ion=f["low"],
                        max_ion=f["high"],
                    )
                )
        compact[key] = dict(
            amp=abs(z),
            cos=z.real,
            sin=-z.imag,
            L=left.tolist(),
            R=right.tolist(),
            t=lines,
        )
    write("runs", summary)
    write("pairs", trace)
    store(
        "trials",
        dict(
            data=compact,
            count=len(todo),
            solves=len(results),
            mass=max(r["conserve"] for r in summary),
        ),
    )


def main(jobs):
    todo = survey()
    group = list(dict.fromkeys(todo.values()))
    print(f"Resolving {len(group)} independent histories", flush=True)
    save(todo, map_order(run, group, jobs))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
