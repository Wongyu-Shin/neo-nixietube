"""Transfer curves and a large-signal check of proposed signal ranges."""

from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from itertools import product
import argparse
import numpy as np
from .sleeve import SETUPS, CONTROL, solve, Drop, PATCH
from .footprint_trials import NOMINAL
from .bounce_meter import Test, stimulus, Probe, transient, estimate, gates, summarize
from .feedback_report import csvfile
from .pulse_report import write

HEIGHTS = np.unique(
    np.r_[1.1, 1.15, 1.20, np.arange(1.25, 4.01, 0.125), np.arange(4.5, 36.1, 0.5)]
)
CONFIGS = {**SETUPS, "back": NOMINAL, "remote": replace(CONTROL, distance=9.0)}
FAMILY = ("all", "pair", "back")


def trajectory(job):
    name, d, h, flip = job
    layout = CONFIGS[name]
    field = solve(layout, Drop(d), h, flip=flip)
    s, _ = field.mesh.solution()
    a, *_ = s.gain(PATCH)
    if abs(a - field.charge[0]) > 1e-8:
        raise ArithmeticError("reciprocity")
    metal = s.metal
    r = s.gain(PATCH)
    a = 1.4
    ring = (r * PATCH**2 - s.gain(a) * a**2) / (PATCH**2 - a**2)
    row = dict(
        name=name,
        d=d,
        h=h,
        flip=int(flip),
        **field.report(),
        pre=metal[3:].sum(),
        center=r[1],
        annulus=r[2],
        first=metal[1],
        second=metal[2],
        rim=-ring[3:].sum(),
        rimCenter=ring[1],
        rimAnnulus=ring[2],
        cap=s.C[3:, 3:].sum(),
    )
    return row


def waveform(job):
    name, pose, q, rf, cf, channel, path = job
    t = Test("scope", incoming=0.10, step=q)
    p = Probe(drive=0.0, rf=rf, cf=cf)
    curve = stimulus(t, path=path)
    raw = transient(p, curve)
    b = summarize(t, p, raw, 64)
    w = estimate(t, p, raw, 64)
    at = gates()
    need = abs(
        np.interp(at[3], curve["t"], curve["pad"])
        - np.interp(at[2], curve["t"], curve["pad"])
    )
    return dict(
        name=name,
        profile=pose,
        q_pC=q,
        rf_Gohm=rf,
        cf_pF=cf,
        channel=channel,
        peak_V=b["peak"],
        node_V=b["node"],
        desired_pC=need,
        reading_pC=abs(w["obs"][1]),
        err_pC=b["local"],
        sample_pC=b["localResidual"],
        arrival_ms=at[3],
    )


def main(jobs):
    detail = ("bare", "all", "pair", "back", "remote")
    cases = [
        (k, d, 0.125, False)
        for k in CONFIGS
        for d in (
            HEIGHTS
            if k in FAMILY
            else (1.1, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0)
            if k in detail
            else (2.0,)
        )
    ]
    cases.extend(
        (k, 2.0, h, rev)
        for k, h, rev in product(detail, (0.2, 0.1, 0.07, 0.05), (False, True))
        if k != "remote" or h >= 0.1
    )
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        data = list(pool.map(trajectory, cases))
        series = []
        for k in FAMILY:
            block = [row for row in data if row["name"] == k and row["h"] == 0.125]
            for pose in ("disk", "rim"):
                channels = [("sleeve", "pre", "gain" if pose == "disk" else "rim", 1)]
                if k == "back":
                    channels += [
                        (
                            "center",
                            "first",
                            "center" if pose == "disk" else "rimCenter",
                            -1,
                        ),
                        (
                            "annulus",
                            "second",
                            "annulus" if pose == "disk" else "rimAnnulus",
                            -1,
                        ),
                    ]
                for channel, pre, delta, s in channels:
                    # The stimulus expects the induction fraction of the side
                    # electrode. A bottom channel has the opposite change.
                    path = (
                        HEIGHTS,
                        np.array([r[pre] for r in block]),
                        np.array([s * r[delta] for r in block]),
                    )
                    series.extend(
                        (k, pose, q, rf, cf, channel, path)
                        for q, rf, cf in product(
                            (0.25, 1.0, 20.0, 40.0, 60.0, -40.0),
                            (0.10, 1.0),
                            (10.0, 22.0, 47.0),
                        )
                    )
        obs = list(pool.map(waveform, series))
    regular = [r for r in data if r["h"] == 0.125]
    verify = [r for r in data if r["h"] != 0.125]
    csvfile("sleeve-path", data)
    csvfile("sleeve-read", obs)
    write("sleeve", dict(path=regular, verify=verify, scope=obs))
    print(len(regular), len(verify), len(obs))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    main(parser.parse_args().jobs)
