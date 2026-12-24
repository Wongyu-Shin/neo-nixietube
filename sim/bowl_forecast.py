"""Chronological predictions with a fixed horizon and no late reference angle.

The video has already been seen. This is a test of information flow in the
calculation, not a blinded test on new drops.
"""

from dataclasses import replace
import json
import numpy as np
from scipy.optimize import least_squares
from .bowl_energy import Setup, advance, rms
from .bowl_report import APP, save, table
from .bowl_sources import time_ms
from .bowl_switch import run
from .bowl_reader import OFFSETS

KINDS = {
    "speed": [0],
    "time": [1, 2],
    "path": [1, 3],
    "both": [1, 2, 3],
    "past": [1, 2, 3],
}
START = 42
HORIZON = 12


def history(delta, ds, pars):
    """The exact state update for linearly interpolated measured angle changes."""
    _, _, lam, mu = pars
    loss = lam * ds + mu * np.abs(delta)
    gain = np.divide(-np.expm1(-loss), loss, out=np.ones_like(loss), where=loss > 0)
    left = np.exp(-loss)
    value = 0.0
    for a, b in zip(left, delta * gain, strict=True):
        value = a * value + b
    return value, np.prod(left)


def prepare(arc, end):
    records = [p for p in arc["points"] if p["i"] <= end]
    if not records or records[0]["i"] != 27 or records[-1]["i"] != end or end < 50:
        raise ValueError("Incomplete training interval")
    angle = np.array([r["deg"] for r in records])
    time = np.array([r["ms"] for r in records])
    # Five points centred on the maximum in frames 38..45.
    peak = 11 + np.argmax(angle[11:19])
    pts = slice(peak - 2, peak + 3)
    c = np.polyfit(time[pts] - time[peak], angle[pts], 2)
    offset = -c[1] / (2 * c[0])
    begin = time[peak] + offset
    first = np.polyval(c, offset)
    if not time[14] < begin <= time[15]:
        raise ValueError("Peak not before start")
    ell = np.median([p["radius_px"] for p in records[15:]]) / arc["ppm"]
    vol = np.median([p["raw_ul"] for p in records[15:]])
    setup = Setup(begin, first, 0.0, ell, vol)
    prev = np.diff(np.radians(np.r_[angle[:15], first]))
    dt = np.diff(np.r_[time[:15], begin]) / (setup.clock * 1000)
    return setup, time[15:] - begin, angle[15:], prev, dt


def baseline(ts, x, ahead):
    # Resample to 2 ms inside the training interval. Delay intervals in the
    # camera file are exact multiples of 2 ms, including skipped frames.
    grid = np.arange(ts[0], ts[-1] + 0.01, 2)
    y = np.interp(grid, ts, x)
    c = np.linalg.lstsq(
        np.column_stack([np.ones(len(y) - 2), y[1:-1], y[:-2]]), y[2:], rcond=None
    )[0]
    past = list(y)
    offsets = np.rint((ahead - ts[-1]) / 2).astype(int)
    for _ in range(offsets[-1]):
        past.append(c[0] + c[1] * past[-1] + c[2] * past[-2])
    return dict(
        ar=np.array(past)[len(y) - 1 + offsets],
        last=np.full_like(ahead, x[-1]),
        mean=np.full_like(ahead, np.mean(x[-8:])),
    )


def fit_setup(s, times, x, delta, ds, kind):
    cols = KINDS[kind]

    def realize(v):
        par = np.zeros(4)
        par[cols] = v[:-1]
        initial, retain = history(delta, ds, par) if kind == "past" else (0.0, 0.0)
        return replace(s, ref=v[-1], initial=initial), par, retain

    def residual(v):
        setup, par, _ = realize(v)
        a = advance(setup, par, times)
        return setup.ref + np.degrees(a[0]) - x

    sols = []
    for seed, base in [([0.9, 3.0, 0.6, 7], 0.0), ([0.6, 1.5, 2.0, 3.0], -10.0)]:
        start = np.r_[np.array(seed)[cols], base]
        sol = least_squares(
            residual,
            start,
            bounds=(
                np.r_[np.zeros(len(cols)), -20.0],
                np.r_[np.array([5.0, 40.0, 40.0, 40.0])[cols], 20.0],
            ),
            diff_step=2e-5,
            xtol=1e-6,
            ftol=1e-7,
            max_nfev=90,
        )
        sols.append(sol)
    best = min(sols, key=lambda v: v.cost)
    return (
        *realize(best.x),
        rms(best.fun),
        bool(best.active_mask.any()),
        bool(best.success),
    )


def split(setup, par, pixels, reader):
    out = []
    for row in reader["results"]:
        if row["at"] not in (24, 36, 40):
            continue
        at = row["at"]
        t = at + OFFSETS
        a = run(setup, par, 0.1, t, None)[0]
        b = run(setup, par, 0.1, t, at)[0]
        diff = (b[0] - a[0]) * setup.len_mm * pixels
        out.append(
            dict(at=at, values=[q["wt"] @ diff for q in row["filters"]], last=diff[-1])
        )
    return out


def forecast(arc, reader, end):
    s, t, x, prev, ds = prepare(arc, end)
    future = time_ms(93, np.arange(end + 1, end + HORIZON + 1)) - s.begin
    answers = []
    for kind, pred in baseline(t, x, future).items():
        answers.append(dict(kind=kind, pred=pred))
    for kind in KINDS:
        setup, par, keep, train, atBound, success = fit_setup(s, t, x, prev, ds, kind)
        pred = setup.ref + np.degrees(advance(setup, par, future)[0])
        interventions = split(setup, par, arc["ppm"], reader) if kind != "speed" else []
        answers.append(
            dict(
                kind=kind,
                pred=pred,
                ref=setup.ref,
                initial=setup.initial,
                carry=keep,
                pars=par,
                train=train,
                bound=atBound,
                success=success,
                switch=interventions,
            )
        )
    # This is the first use of future measured angles.
    follow = np.array(
        [p["deg"] for p in arc["points"] if end < p["i"] <= end + HORIZON]
    )
    if len(follow) != HORIZON:
        raise ValueError("Incomplete validation interval")
    for row in answers:
        row["test"] = rms(row["pred"] - follow)
    return dict(
        end=end,
        length=s.len_mm,
        first=s.first,
        t=future + s.begin,
        follow=follow,
        rows=answers,
    )


def main():
    arc = json.loads((APP / "arc.json").read_text())
    reader = json.loads((APP / "camera.json").read_text())
    results = []
    flat = []
    switches = []
    for end in range(59, 84, 2):
        f = forecast(arc, reader, end)
        results.append(f)
        for r in f["rows"]:
            flat.append(
                dict(
                    last_train=end,
                    law=r["kind"],
                    forecast12_deg=r["test"],
                    length_mm=f["length"],
                    train_deg=r.get("train", ""),
                    eq_deg=r.get("ref", ""),
                    initial=r.get("initial", ""),
                    retain=r.get("carry", ""),
                    bound=r.get("bound", ""),
                    solver_success=r.get("success", ""),
                    **dict(
                        zip(
                            ("b", "k", "lambda", "mu"),
                            r.get("pars", [""] * 4),
                            strict=True,
                        )
                    ),
                )
            )
            for change in r.get("switch", []):
                switches.append(
                    dict(
                        last_train=end,
                        law=r["kind"],
                        at_ms=change["at"],
                        after12_px=change["last"],
                        eta=0.1,
                        **{
                            z["mode"]: val
                            for val, z in zip(
                                change["values"],
                                reader["results"][0]["filters"],
                                strict=True,
                            )
                        },
                    )
                )
        print(end, [round(r["test"], 3) for r in f["rows"]], flush=True)
    save("forecast", dict(span=HORIZON, results=results))
    table("forecast", flat)
    table("transfer", switches)


if __name__ == "__main__":
    main()
