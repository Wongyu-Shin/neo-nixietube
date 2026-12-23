"""Wave vs. geometric readout comparators, including an independent calibration."""

from dataclasses import replace
from argparse import ArgumentParser
import json
import numpy as np
from .tilt_runs import map_order, write, store, APP
from .tilt_paths import OPT, READERS
from .tilt_wave import resolved
from .tilt_light import signal, buckets
from .tilt_prism import pair_image
from .tilt_decode import sample, transfer, metrics


def mode(spec):
    p, h, order, a, t, aperture = spec
    g, q = p.build()
    theta = next(p.run(g, q, [t], orders=(1, 1)))["theta"]
    ray = pair_image(g, theta, a, order)
    wave = resolved(g, theta, a, order, h=h, aperture=aperture)

    def amp(v):
        y = 100 * signal(buckets(g, v, a))
        return float(y) if p.repeat == 1 else 2 * abs(np.fft.rfft(y)[1]) / len(y)

    return dict(
        size=p.repeat,
        ms=t,
        nx=p.nx,
        nz=p.nz,
        h=h,
        nm=a.nm,
        angle=a.angle,
        a=order[0],
        b=order[1],
        aperture=aperture,
        ray=amp(ray),
        wave=amp(wave["line"]),
        firstOnly=amp(wave["primary"]),
        **{k: v for k, v in wave.items() if k not in ("line", "primary")},
    )


def tests():
    tasks = []
    for arm in READERS:
        for n, extra in [
            (1, [12, 18, 24, 36, 52]),
            (3, [28, 40, 56, 76]),
            (5, [54, 72]),
        ]:
            p = replace(OPT, repeat=n, nx=48, nz=28)
            for k in extra:
                tasks.append((p, k, (5, 3), arm, 10.0, 0.025))
            if n == 1:
                for quad in [(1, 1), (3, 1), (7, 3), (9, 5), (13, 5)]:
                    tasks.append((p, 24, quad, arm, 10.0, 0.025))
                for stop in [0.008, 0.012, 0.018, 0.035, 0.045]:
                    tasks.append((p, 32, (5, 3), arm, 10.0, stop))
                tasks.append(
                    (
                        replace(p, pitch=400, front=100, nx=96, nz=40),
                        32,
                        (9, 5),
                        arm,
                        10.0,
                        0.025,
                    )
                )
    return tasks


def specimen(label):
    p, cam, source = sample(label)
    g, q = p.build()
    q = source(g.x / g.c.pitch - 0.5) * 1.0e-6
    t = [6.0, 10.0, 14.0]
    return p, [r["theta"] for r in p.run(g, q, t, orders=(1, 1))]


def resolve(task):
    p, theta, cam, h, quad, ap = task
    g, _ = p.build()
    r = resolved(g, theta, cam, quad, h=h, aperture=ap)
    ray = pair_image(g, theta, cam, quad)
    return np.stack([r["line"], ray]), r["tail"]


def blind(jobs):
    labels = ["plus", "minus", "truth", "six", "mix", "fold"]
    shapes = map_order(specimen, labels, jobs)
    orders = (5, 3)
    # All columns are independently propagated, followed by Simpson's
    # exposure integration. Compare the same time samples in both models.
    cases = [
        (p, theta, a, 96, orders, 0.025)
        for p, history in shapes
        for theta in history
        for a in READERS
    ]
    cases.extend(
        (shapes[2][0], shapes[2][1][1], eye, hh, ordr, 0.025)
        for hh, ordr in [(128, orders), (96, (7, 5))]
        for eye in READERS
    )
    rows = map_order(resolve, cases, jobs)
    old = json.loads((APP / "inverse.json").read_text())
    results = [{}, {}]
    drawn = []
    audits = []
    for i, (label, (p, _)) in enumerate(zip(labels, shapes)):
        g, _ = p.build()
        images = np.stack([r[0] for r in rows[6 * i : 6 * (i + 1)]])
        means = np.tensordot(
            [1 / 6, 4 / 6, 1 / 6], images.reshape(3, 2, 2, g.n), axes=1
        )
        for j in [0, 1]:
            pair = np.stack([buckets(g, x, a) for x, a in zip(means[:, j, :], READERS)])
            vals = 100 * signal(pair)
            results[j][label] = dict(value=vals.tolist(), q=old["data"][label]["q"])
            for a, channels in enumerate(pair):
                for k, (left, r) in enumerate(channels):
                    drawn.append(
                        dict(
                            key=label,
                            model=["wave", "ray"][j],
                            arm="AB"[a],
                            index=k,
                            left=left,
                            right=r,
                            signal=vals[a, k],
                        )
                    )
    for i, k in enumerate(
        [14, 15, len(rows) - 4, len(rows) - 3, len(rows) - 2, len(rows) - 1]
    ):
        p, _, arm, h, quad, ap = cases[k]
        g, _ = p.build()
        s = 100 * signal(buckets(g, rows[k][0][0], arm))
        audits.append(
            dict(arm="AB"[i % 2], h=h, nm=quad[0], angles=quad[1], signals=s.tolist())
        )
    summaries = []
    for data, label in zip(results, ["wave", "ray"]):
        for model, name in zip(results, ["wave", "ray"]):
            ms = metrics(data, transfer(model))
            summaries.extend(
                dict(sensor=label, cal=name, **m)
                for m in ms
                if m["key"] not in ("plus", "minus")
            )
    write("wave-read", drawn)
    write("wave-test", summaries)
    return dict(
        wave=results[0],
        ray=results[1],
        test=summaries,
        audit=audits,
        tail=max(r[1] for r in rows),
    )


def main(jobs):
    rows = map_order(mode, tests(), jobs)
    write("wave", rows)
    print("Resolved", len(rows), "harmonic and optical checks", flush=True)
    store("modal", dict(checks=rows, **blind(jobs)))


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--jobs", type=int, default=2)
    main(parser.parse_args().jobs)
