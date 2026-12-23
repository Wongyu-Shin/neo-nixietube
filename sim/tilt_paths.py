"""Compare the transparent one-pass and two complementary TIR channels."""

from argparse import ArgumentParser
from dataclasses import replace
from itertools import product
import numpy as np
from .tilt_cell import Section
from .tilt_light import buckets, signal
from .tilt_static import layer, EPS
from .tilt_prism import A, B, pair_image
from .tilt_runs import Trial, write, store, map_order, integrate

OPT = Trial(front=155)
TIMES = np.arange(6, 15, dtype=float)
READERS = (A, B)


def pickup(g):
    """Peak opposite charge on a contacting equipotential at the bias edge.

    At gap=0, evaluate the upper glass displacement analytically from
    the LC trace. No free charge, no initial ionic separation.
    """
    c = g.c
    v = g.field(*g.state(), 0.0, c.bias, gap=0.0)
    s, h = layer(g.k, c.front, c.glass)
    self_term, m = g.film
    return -np.fft.irfft(h * m * np.fft.rfft(v[-1]) / (s + self_term)) * EPS * 1e6


def frames(
    p, cal=0.0, induced=False, charge=None, cam=READERS, order=(5, 3), times=TIMES
):
    g, q = p.build()
    if cal:
        g = Section(g.c.resized(gap=cal * 1.0e-6), n=p.nx, m=p.nz, film=p.film * 1.0e-9)
    if charge is not None:
        q = charge(g) * 1.0e-6
    if induced:
        q = q + 1e-6 * pickup(g)
    traces = []
    for f in p.run(g, q, times, orders=(1, 1)):
        lines = np.stack([pair_image(g, f["theta"], eye, order) for eye in cam])
        pair = np.stack(
            [buckets(g, line, eye).reshape(-1, 2) for line, eye in zip(lines, cam)]
        )
        traces.append(
            dict(
                pair=pair,
                line=lines,
                theta=f["theta"],
                balance=max(abs(g.inventory(f["ions"]) - 1)),
            )
        )
    return g, traces


def main_component(s, p):
    # q(x)=q cos(kx+phase). Do not attach the sign of the uniform
    # sensitivity to the spatially shifted two-pass measurement.
    if p.repeat == 1:
        return s[:, 0] + 0j
    x = (np.arange(p.repeat) + 0.5) * (2 * np.pi / p.repeat) + np.deg2rad(p.phase)
    return 2 * np.mean(s * np.exp(-1j * x), axis=1)


def path_run(spec):
    p, cal, induced = spec
    g, ts = frames(p, cal, induced)
    pair = integrate(TIMES, [r["pair"] for r in ts])
    half = signal(pair) * 100
    z = main_component(half, p)
    line = integrate(TIMES, [r["line"] for r in ts])
    return dict(
        a=z[0].real,
        ai=z[0].imag,
        b=z[1].real,
        bi=z[1].imag,
        ampA=abs(z[0]),
        ampB=abs(z[1]),
        aMean=half[0].mean(),
        bMean=half[1].mean(),
        mass=max(f["balance"] for f in ts),
        pickup=max(abs(pickup(g))),
        pair=pair.tolist(),
        lines=line.tolist(),
        times=np.round([signal(r["pair"]) * 100 for r in ts], 5).tolist(),
    )


def cases():
    jobs = {}

    def add(k, p=OPT, cal=0.0, induced=False, **kwargs):
        jobs[k] = (replace(p, **kwargs), cal, induced)

    add("wide")
    for i, v in enumerate([(100, 400), (100, 200), (100, 132), (155, 200), (260, 200)]):
        add(f"compare/{i}", front=v[0], pitch=v[1])
    for q in [-30, -20, -10, -5, -3, -1, -0.3, 0, 0.3, 1, 3, 5, 10, 20, 30, 50]:
        add(f"wide/{q}", q=q)
    for v in [-5, -3, -1, 0, 1, 3, 5]:
        add(f"cal/{v}", cal=20.0, q=0, speed=-1, volts=v)
    for length, speed in product([0, 50, 250, 1000, -1], [1, 10, 100, -1]):
        add(f"lift/{length}/{speed}", length=length, speed=speed)
    for count in [3, 4, 5, 6, 8, 10]:
        p = replace(OPT, repeat=count, nx=48, nz=28, length=-1)
        add(f"wave/{count}", p)
        if count not in (3, 5):
            continue
        for key, kw in [
            ("fine", dict(nx=80, nz=44, dt=62.5)),
            ("control", dict(q=0)),
            ("reversed", dict(q=-10)),
            ("tenth", dict(q=1)),
            ("start", dict(start=2)),
            ("stop", dict(start=8)),
            ("low", dict(speed=1)),
            ("fast", dict(speed=100)),
            ("half", dict(phase=45)),
            ("off", dict(bias=0)),
            ("flip", dict(bias=-5)),
            ("flex", dict(flex=10)),
            ("early", dict(start=-5)),
            ("ground", dict(length=0)),
            ("mixed", dict(offset=10)),
        ]:
            add(f"wave/{count}/{key}", p, **kw)
    for q, flex, inj in product([0, 1, 10], [-10, 0, 10], [False, True]):
        add(f"touch/{q}/{flex}/{int(inj)}", induced=inj, q=q, flex=flex)
    for label, kw in [
        ("planar", dict(tilt=0)),
        ("negative", dict(tilt=-2)),
        ("mesh", dict(nx=128, nz=64, dt=62.5)),
        ("late", dict(start=2)),
        ("earlier", dict(start=-5)),
        ("delay", dict(start=8)),
        ("slow", dict(ions=0.1)),
        ("fast", dict(ions=10, dt=50)),
        ("none", dict(ions=0)),
        ("low", dict(bias=1)),
        ("high", dict(bias=3)),
        ("flip", dict(bias=-5)),
        ("no", dict(bias=0)),
        ("nonlinear", dict(q=30, ions=0)),
        ("reverse", dict(q=50, ions=0)),
    ]:
        add("test/" + label, **kw)
    return jobs


def save(tasks, rows):
    mapping = dict(zip(dict.fromkeys(tasks.values()), rows))
    digest = []
    traces = []
    compact = {}
    plotted = {
        "wide",
        "wide/0",
        "wide/-10",
        "compare/0",
        "compare/1",
        "compare/4",
        "cal/3",
        "wide/1",
        "wave/3",
        "wave/4",
        "wave/5",
        "wave/6",
        "wave/8",
        "wave/10",
    }
    for key, spec in tasks.items():
        p, cal, inj = spec
        r = mapping[spec]
        summary = {k: v for k, v in r.items() if k not in ("lines", "times", "pair")}
        digest.append(dict(key=key, **vars(p), cal=cal, induced=int(inj), **summary))
        lite = dict(
            a=r["a"], b=r["b"], ampA=r["ampA"], ampB=r["ampB"], pickup=r["pickup"]
        )
        if key in plotted:
            lite.update(
                lines=np.round(r["lines"], 6).tolist(), pair=r["pair"], times=r["times"]
            )
        for j, eye in enumerate("AB"):
            for i, bucket in enumerate(r["pair"][j]):
                traces.append(
                    dict(
                        key=key,
                        arm=eye,
                        i=i,
                        x=(i + 0.5) * p.pitch,
                        left=bucket[0],
                        right=bucket[1],
                        half_pp=(bucket[0] - bucket[1]) * 50,
                    )
                )
        compact[key] = lite
    write("reflection", digest)
    write("strips", traces)
    store(
        "paths",
        dict(cases=compact, solves=len(rows), mass=max(r["mass"] for r in rows)),
    )


def main(jobs):
    tasks = cases()
    todo = list(dict.fromkeys(tasks.values()))
    print(len(todo), "two-path sequences", flush=True)
    save(tasks, map_order(path_run, todo, jobs))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
