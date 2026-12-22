"""Join initial ion returns, independent screens and charge-limited histories."""

import argparse
import json
from pathlib import Path
import math

import numpy as np
from scipy.optimize import least_squares
from .distribution import WEB
from .feedback_report import csvfile
from .pulse import E, Trial
from .pulse_delay import cases, Arrival
from .pulse_trials import fronts, histories, series
from .pulse_light import response

# Dielis 1979 Fig. 5.3 (print p.105, PDF p.111). Filled dots only.
# PDF page rendered at a height of 1380 pixels. This is a manual reading
# of a scanned graph, not an electronic table of laboratory observations.
POINTS = [
    [240, 550],
    [240, 579],
    [240, 589],
    [301, 630],
    [330, 621],
    [331, 638],
    [378, 705],
    [446, 829],
    [493, 856],
    [492, 882],
    [511, 865],
    [515, 905],
    [549, 900],
    [550, 908],
    [584, 947],
    [605, 937],
    [604, 981],
    [624, 993],
    [679, 1055],
    [703, 1051],
    [721, 1069],
    [743, 1101],
]


def write(name, content):
    def encode(o):
        if isinstance(o, np.ndarray):
            return encode(o.tolist())
        if isinstance(o, dict):
            return {k: encode(v) for k, v in o.items()}
        if isinstance(o, (tuple, list)):
            return [encode(v) for v in o]
        if isinstance(o, (float, np.floating)):
            return float("%.8g" % o)
        if isinstance(o, np.integer):
            return int(o)
        return o

    (WEB / (name + ".json")).write_text(
        json.dumps(encode(content), separators=(",", ":"), allow_nan=False) + "\n"
    )


def mobility(td, a=70.43216181, b=1.32524814):
    return 4.07 / (1.0 + (td / a) ** b) ** (0.5 / b)


def graph_points():
    x, y = np.array(POINTS).T
    td = 10 * 10 ** ((x - 132.5) / 312.7)
    k = 1 + (1122.5 - y) / 185.36
    result = least_squares(lambda ab: np.log(mobility(td, *ab) / k), [72.0, 2.0]).x
    assert np.allclose(result, [70.43216181, 1.32524814], rtol=1.0e-6)
    return [
        dict(
            px_x=a, px_y=b, Td=t, K0_cm2_Vs=u, fit=mobility(t), rel=mobility(t) / u - 1
        )
        for (a, b), t, u in zip(POINTS, td, k)
    ]


def interval(k, n):
    """Wilson score interval. Sampling variability only."""
    p = k / n
    z = 1.95996398454
    d = 1 + z * z / n
    m = (p + z * z / (2 * n)) / d
    w = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return max(float(m - w), 0.0) if k else 0.0, min(float(m + w), 1.0)


def first(folder):
    points = graph_points()
    csvfile("pulse-mobility", points)
    details = []
    export = []
    cut = np.array(
        [
            0.05,
            0.1,
            0.25,
            0.5,
            1.0,
            1.5,
            2.0,
            3.0,
            4.0,
            5.0,
            7.5,
            10.0,
            15.0,
            20.0,
            30.0,
            40.0,
            60.0,
            80.0,
            120.0,
        ]
    )
    for name in cases():
        with np.load(folder / f"delay-{name}.npz") as z:
            data = dict(z)
        config = json.loads(str(data["config"]))
        b = Trial(**config).board().domain()
        a = Arrival(data)
        s = a.summary()
        quantile = np.quantile(a.us, [0.1, 0.25, 0.5, 0.75, 0.9, 0.99])
        total = data["counts"].sum(0)
        births = s["trace"][:, a.sites, :].mean(1)
        cdf = np.searchsorted(np.sort(a.us), cut, side="right") / len(a.us)
        rates = s["rates"]
        doubling = [math.log(2.0) / r if r is not None else None for r in rates]
        common = dict(
            name=name,
            Q_pC=config["q"],
            x_mm=config["x"],
            torr=config["p"],
            side_mm=b.y[-1],
            top_mm=b.z[-1],
            h_mm=b.step,
            D_scale=config["diffusion"],
            starts=config["count"],
            ions=int(total[3]),
            returned=len(a.us),
            residual=int(total[34]),
            rho=s["rho"],
            lo=s["lo"],
            hi=s["hi"],
            TdMax=data["counts"][:, 35].max(),
            short_fraction=total[37] / total[38],
            long_fraction=total[36] / total[38],
            p10_us=quantile[0],
            p50_us=quantile[2],
            p90_us=quantile[4],
        )
        for i, g in enumerate([0.02, 0.03, 0.04, 0.05]):
            export.append(
                common
                | dict(
                    gamma=g,
                    gain=g * s["rho"],
                    rate_per_us=rates[i],
                    doubling_us=doubling[i],
                    **{f"gen{j + 1}": p for j, p in enumerate(births[i])},
                )
            )
        details.append(
            common
            | dict(cdf=cdf, quantile=quantile, generation=births, double=doubling)
        )
    csvfile("pulse-arrivals", export)
    samples = []
    trials = []
    for name in fronts():
        d = np.load(folder / f"single-{name}.npz")
        c = json.loads(str(d["config"]))
        h = d["history"].astype(int)
        reached = h[:, 1] == 1
        k = int(reached.sum())
        n = len(h)
        censored = int(np.count_nonzero(h[:, 1] == 0))
        bounds = interval(k, n)
        samples.append(
            dict(
                name=name,
                q=c["q"],
                x=c["x"],
                p=c["p"],
                gamma=c["gamma"],
                n=n,
                k=k,
                uncertain=censored,
                stop=n - k - censored,
                interval=bounds,
                median=np.median(h[reached, 2]) * 0.001 if k else None,
                # Positive is the observed first crossing in half-us steps.
                # -1 is extinct, zero is live at the end of the window.
                flags=np.where(reached, h[:, 2] // 500, h[:, 1]),
            )
        )
        for i, row in enumerate(h):
            trials.append(
                dict(
                    name=name,
                    q_pC=c["q"],
                    x_mm=c["x"],
                    Torr=c["p"],
                    gamma=c["gamma"],
                    row=i + 1,
                    seed=row[0],
                    outcome=["live", "crossed", "extinct"][row[1]],
                    time_ns=row[2],
                    peak_live_ions=row[3],
                    total_ions=row[4],
                    Ne3p=row[5],
                    launched=row[6],
                    final_e=row[7],
                    final_ions=row[8],
                )
            )
    csvfile("pulse-seeds", trials)
    write(
        "pulse-arrivals",
        dict(samples=samples, groups=details, times=cut, points=points),
    )


def us_series(key, t, data):
    """One-us targets. Record the last full field tick, with its actual time."""
    v = data["stats"]
    edges = np.arange(1, int(np.ceil(v[-1, 0] / 1000.0)) + 1) * 1000.0
    indices = np.searchsorted(v[:, 0], edges + 1.0e-8, side="right") - 1
    assert (indices >= 0).all() and indices[-1] == len(v) - 1
    # Turning on the small dt at half-microsecond crossings can offset
    # tick ends. Never move a count to a time preceding its field refresh.
    lag = edges[:-1] - v[indices[:-1], 0]
    assert np.all((lag >= -1e-7) & (lag < t.dt + 1e-7))
    assert np.all(np.diff(indices) > 0)
    increments = (
        np.add.reduceat(v[:, [18, 20, 27]], np.r_[0, indices[:-1] + 1], axis=0)
        * t.weight
    )
    result = []
    for j, (ix, (created, excited, emitted)) in enumerate(zip(indices, increments)):
        row = v[ix]
        result.append(
            dict(
                name=key,
                t_us=row[0] * 0.001,
                peak_V=row[6],
                field_pJ=row[5],
                liquid_pC=row[3],
                glass_pC=row[2],
                patch_pC=row[13],
                external_pC=row[4],
                e_live=int(row[48] * t.weight),
                ion_live=int(row[49] * t.weight),
                newly_ionized=int(created),
                direct_3p=int(excited),
                launched=int(emitted),
            )
        )
    return result


def measure(folder, key, prefix="pulse", trial=Trial):
    with np.load(folder / f"{prefix}-{key}.npz") as d:
        v = d["stats"]
        t = trial(**json.loads(str(d["config"])))
        rows = us_series(key, t, dict(stats=v))
        energy = float(d["energy0"])
        voltage = float(d["volts0"])
        snapshot = d["frames"] if "frames" in d else None
    real = t.feedback == "full"
    last = v[-1]
    macro = t.weight * E
    count = v[:, 15:].sum(0) * t.weight
    delta = energy - last[5]
    r = response(folder.parent / "inputs", t.p)
    lum = r.exposure(count[16:26])
    if real:
        # Independent accumulated balance closes against kinetic energy leaving
        # the volume, kinetic and inelastic losses and ion work.
        check = (
            count[30]
            + count[29]
            + count[41]
            - count[31]
            + last[47] * t.weight
            + count[28]
        ) * E - v[:, 8].sum()
        assert abs(delta - check) < 1.0e-4
    xp = [row["direct_3p"] for row in rows]
    quant = np.searchsorted(np.cumsum(xp), np.array([0.1, 0.5, 0.9]) * sum(xp))
    left = last[48:50] * t.weight
    peak = v[:, 49].argmax()
    cross = np.flatnonzero(v[:, 49] * t.weight >= t.onset)
    summary = dict(
        name=key,
        x=t.x,
        p=t.p,
        gamma=t.gamma,
        q=t.q,
        dt_ns=t.dt,
        begin_ns=t.first,
        seed=t.seed,
        samples=t.count,
        weight=t.weight,
        cluster=t.cluster,
        box=t.box,
        feedback=t.feedback,
        kinetic_electrons=int(count[12]),
        initial_V=voltage,
        end_V=last[6],
        V_change=voltage - last[6],
        duration=last[0] / 1000.0,
        liquid=last[3],
        glass=last[2],
        patch=last[13],
        escaped=last[4],
        ions=int(count[3]),
        returned=int(count[11]),
        ion_wall=int(count[9]),
        electrons=int(left[0]),
        remaining=int(left[1]),
        maximum=int(v[peak, 49] * t.weight),
        max_at=v[peak, 0] / 1000.0,
        first1000=v[cross[0], 0] / 1000.0 if len(cross) else None,
        direct=int(count[5]),
        s=int(count[4]),
        collisions=int(count[7]),
        flash_pJ=lum["J"] * 1.0e12,
        exposure_nlms=lum["photopic"] * 1.0e9,
        first10=rows[quant[0]]["t_us"] if sum(xp) else None,
        half=rows[quant[1]]["t_us"] if sum(xp) else None,
        ninety=rows[quant[2]]["t_us"] if sum(xp) else None,
        initial_pJ=energy,
        drop_pJ=delta if real else None,
        end_pJ=last[5] if real else None,
        work_e=count[26] * E,
        work_ion=count[28] * E,
        collision_loss=count[30] * E,
        launch_pJ=count[31] * E,
        e_absorbed=count[29] * E,
        e_final=last[47] * macro,
        contact_pJ=count[41] * E,
        defect=v[:, 8].sum() if real else None,
        work_error=np.abs(v[:, 9]).max() if real else None,
        charge_error=np.abs(v[:, 10]).max(),
        kinetic_error=np.abs(v[:, 11]).max(),
        voltage_error=v[:, 12].max(),
        merge_error=v[:, 57].max(),
        merged=int(v[:, 60].sum()),
        max_packet=int(v[:, 61].max()),
        steps=len(v),
        max_space=snapshot[:, 4].max() if snapshot is not None else None,
        max_peak_effect=np.max(abs(snapshot[:, 2] - snapshot[:, 3]))
        if snapshot is not None
        else None,
    )
    return summary, rows


def pulses(folder, keys=None):
    if keys is None:
        keys = list(histories(folder)) + list(series())
    table = []
    numbers = []
    curves = {}
    for key in keys:
        summary, rows = measure(folder, key)
        numbers.extend(rows)
        table.append(summary)
        if key in [
            "one0",
            "one1",
            "one2",
            "lifted",
            "original",
            "lid",
            "sides",
            "middle",
            "tight",
            "secondary",
            "high",
            "low",
            "matched",
            "dense",
            "cloud",
        ]:
            curves[key] = dict(
                t=[r["t_us"] for r in rows],
                volts=[r["peak_V"] for r in rows],
                ions=[r["ion_live"] for r in rows],
                light=[r["direct_3p"] for r in rows],
                glass=[r["glass_pC"] for r in rows],
                metal=[r["liquid_pC"] for r in rows],
                external=[r["external_pC"] for r in rows],
                electrons=[r["e_live"] for r in rows],
                energy=[r["field_pJ"] for r in rows],
            )
    csvfile("pulse-ledger", table)
    csvfile("pulse-clock", numbers)
    write("pulse-runs", dict(table=table, curves=curves))
    return table


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("stages", nargs="*", choices=["first", "pulses"])
    args = parser.parse_args()
    for stage in args.stages or ["first", "pulses"]:
        if stage == "first":
            first(args.folder)
        if stage == "pulses":
            pulses(args.folder)
