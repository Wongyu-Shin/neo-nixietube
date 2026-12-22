"""Reduce avalanche histories to reproducible teaching data and audit tables."""

import argparse
import csv
import json
from pathlib import Path

import numpy as np

from .distribution import WEB, PUBLIC
from .electron import NS
from .feedback import area_of, generate, path, reference

GROUPS = [
    "sweep",
    "materials",
    "cross",
    "pressures",
    "late",
    "backing",
    "support_check",
    "cycle",
    "resolution",
    "matching",
    "trade",
]


def width(matrix):
    return np.max(np.abs(np.linalg.eigvals(matrix)), axis=-1)


def bootstrap(events, sites, seed, b=512):
    """Stratify by spatial site. A block contains one draw per site."""
    repeat, _, groups = events.shape
    batches = np.stack([events[:, sites == i, :].mean(1) for i in range(groups)], 1)
    M = batches.mean(0)
    rng = np.random.default_rng(seed ^ 0x61D73FBA)
    if groups <= 50:
        counts = rng.multinomial(repeat, np.full(repeat, 1 / repeat), size=b) / repeat
        lower, upper = np.percentile(
            width(np.einsum("br,rij->bij", counts, batches)), [2.5, 97.5]
        )
    else:
        lower = upper = None
    return M, float(width(M)), lower, upper


def survival(events, sites, gammas=(0.01, 0.03, 0.05, 0.1), steps=6):
    """Reach generation t starting at one site group, in the frozen field.

    Each positive charge unit independently releases at most one electron.
    Arrival locations are correlated within one family. Replacements are
    drawn uniformly within an arrival bin.
    """
    gamma = np.array(gammas)
    repeat, _, m = events.shape
    sample = events.reshape(-1, m)
    probability = np.ones((m, len(gamma)))
    trace = []
    assert gamma.min() >= 0.0 and gamma.max() < 1
    for _ in range(steps):
        alive = -np.expm1(sample @ np.log1p(-gamma * probability))
        by_site = alive.reshape(repeat, -1, len(gamma)).mean(0)
        update = np.stack([by_site[sites == i].mean(0) for i in range(m)])
        assert update.min() > -1.0e-10 and (update - probability).max() < 1.0e-10
        trace.append(update)
        probability = update
    return np.stack(trace, axis=2).transpose(1, 0, 2)


def stats(c, data):
    counts, events, sites = [data[k] for k in ("counts", "returns", "sites")]
    r, l, k = counts.shape
    assert k == 27 and events.shape[:2] == (r, l) and np.all(events >= 0)
    assert np.array_equal(events, np.floor(events))
    assert (counts[:, :, 9] == 0).all() and counts[:, :, 10].max() < 1.0e-6
    assert np.all(events.sum(2) <= counts[:, :, 3])
    m, rho, lo, hi = bootstrap(events, sites, c["seed"])
    count = counts.reshape(-1, k)
    ions = count[:, 3]
    number = len(ions)
    area = area_of(c["key"])
    scale = c["density"] if c["name"] != "cycle" else None
    base = c["key"] in ("clear", "half", "heavy") and c["name"] not in (
        "materials",
        "cross",
    )
    row = dict(
        group=c["name"],
        id=c["id"],
        key=c["key"],
        seed=c["seed"],
        torr=c["p"],
        scale=(scale / reference(c["key"], c["p"])) if base else None,
        density=scale,
        area=area if scale else None,
        pC=scale * area if scale else None,
        time_ns=c["stop"] * NS,
        kt_eV=c["kt"],
        mode=c["mode"],
        share=c["share"],
        boundary=c["cutoff"],
        mirror=c["flip"],
        rows=c.get("rows", 3),
        cols=c.get("cols", 5),
        samples=number,
        repeats=r,
        sites=l,
        rho=rho,
        low=lo,
        high=hi,
        ions=ions.mean(),
        back=events.sum() / number,
        photons=count[:, 5].mean(),
        noion=(ions == 0).mean(),
        zero=(events.sum(2) == 0).mean(),
        direct=count[:, 5].sum(),
        plus1=count[:, 13].sum(),
        plus2=count[:, 14].sum(),
        plus3=count[:, 15].sum(),
        timeouts=int(count[:, 8].sum()),
        timeout=count[:, 8].sum() / (ions + 1).sum(),
        error_eV=count[:, 10].max(),
        late_eV=count[:, 26].max(),
    )
    assert abs(np.bincount(sites) @ m.sum(1) / l - row["back"]) < 1.0e-8
    small = dict(matrix=m.round(7).tolist(), seeds=np.bincount(sites).tolist())
    if c["name"] == "late":
        small["survive"] = survival(events, sites).round(9).tolist()
        small["light"] = (
            np.array([counts[:, sites == j, 5].mean() for j in range(len(m))])
            .round(6)
            .tolist()
        )
    return row, m, small


def encode(obj):
    if isinstance(obj, dict):
        return {k: encode(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [encode(v) for v in obj]
    if isinstance(obj, float):
        return float("%.9g" % obj)
    return obj


def write(key, obj):
    (WEB / (key + ".json")).write_text(
        json.dumps(encode(obj), allow_nan=False, separators=(",", ":")) + "\n"
    )


def csvfile(key, rows):
    with (PUBLIC / ("metal-" + key + ".csv")).open("w", newline="") as f:
        table = csv.DictWriter(f, fieldnames=list(rows[0]))
        table.writeheader()
        table.writerows(rows)


def reduce(folder, groups=GROUPS):
    series = []
    matrices = []
    with (PUBLIC / "metal-return.csv").open("w", newline="") as out:
        table = csv.writer(out)
        table.writerow(
            ["group", "id", "key", "source_0", "destination_0", "mean_charge_units"]
        )
        for name in groups:
            for c in generate(name):
                with np.load(path(folder, c)) as data:
                    assert json.loads(str(data["config"])) == c
                    row, M, item = stats(c, data)
                series.append(row)
                if name == "late":
                    matrices.append(item)
                for i, j in zip(*np.nonzero(M)):
                    table.writerow([name, c["id"], c["key"], i, j, M[i, j]])
    csvfile("feedback", series)
    compared = []
    for s in json.loads((folder / "townsend.json").read_text()):
        compared.append(
            dict(
                ep=s["ep"],
                mode=s["mode"],
                share=s["share"],
                ref=s["ref"],
                eta=s["eta"],
                sem=s["sem"],
                n=s["short"]["n"],
                fail=sum(s[j]["timeout"] + s[j]["failure"] for j in ("short", "long")),
                error=max(s[j]["error"] for j in ("short", "long")),
                a=s["short"]["collected"],
                b=s["long"]["collected"],
            )
        )
    csvfile("plane", compared)
    draw = [
        {
            k: s[k]
            for k in (
                "group",
                "id",
                "key",
                "torr",
                "scale",
                "density",
                "area",
                "pC",
                "rows",
                "cols",
                "samples",
                "rho",
                "low",
                "high",
                "ions",
                "back",
                "photons",
                "noion",
                "zero",
                "timeout",
            )
        }
        for s in series
    ]
    write("matrices", matrices)
    write(
        "feedback",
        dict(
            samples=sum(s["samples"] for s in series),
            configs=len(series),
            maxError=max(s["error_eV"] for s in series),
            rows=draw,
            plane=compared,
        ),
    )
    print(
        "experiments",
        len(draw),
        "samples",
        sum(s["samples"] for s in series),
        "largest error",
        max(s["error_eV"] for s in series),
    )
    support = json.loads((folder / "backing.json").read_text())
    cycles = []
    for h, panels in [(0.2, 12), (0.2, 24), (0.25, 12), (0.125, 12)]:
        group = json.loads((folder / f"cycle-{h:g}-{panels}.json").read_text())
        for t in group:
            assert (
                abs(t["energy"] - t["startEnergy"] - t["work"] + t["dissipation"])
                < 1.0e-8
            )
            cycles.append(dict(h=h, panels=panels, **t))
    csvfile("cycle", cycles)
    csvfile("backing", [dict(key=k, **v) for k, v in support.items()])
    write("shutter", dict(support=support, cycles=cycles))


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("folder", type=Path)
    reduce(a.parse_args().folder)
