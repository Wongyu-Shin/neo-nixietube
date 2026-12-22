"""Summaries for the finite charge patch, keeping measurements and inputs separate."""

import argparse
import json
from pathlib import Path

import contourpy
import numpy as np

from .distribution import loaded
from .electron import NS
from .feedback_report import bootstrap, csvfile, survival, write
from .patch import variants
from .patch_gas import SERIES, path, settings
from .patch_rate import BOARDS


def geometry(folder):
    tracks = {}
    table = []
    for label, board in variants().items():
        rows = json.loads((folder / (label + "-work.json")).read_text())
        track = []
        full = board.length * board.width
        scale = 100 / full
        for r in rows:
            row = dict(
                x=r["x"],
                area=r["area"],
                nJ=r["energy"] * scale**2 / 1000,
                volts=r["peak"] * scale,
                relative=r["v"] * scale,
                charge=scale * r["area"],
                above=r.get("above"),
                balance=r.get("balance"),
            )
            used = row["x"] >= 0
            if used:
                assert abs(row["area"] - full) < 1.0e-7
            force = None
            if row["x"] > 0:
                force = (row["nJ"] - track[-1]["nJ"]) / (row["x"] - track[-1]["x"])
            track.append(row)
            table.append(
                dict(
                    board=label,
                    dx_mm=board.step,
                    x_mm=row["x"],
                    area_mm2=row["area"],
                    square_pC=row["charge"],
                    energy_nJ=row["nJ"],
                    peak_V=row["volts"],
                    drop_V=row["relative"],
                    above_fraction=row["above"],
                    last_interval_uN=force,
                    unscaled_error_pJ=row["balance"],
                )
            )
        tracks[label] = track
    csvfile("patch-work", table)
    return tracks


def lines(folder, tracks):
    result = []
    for c in settings("screen"):
        if c["p"] != 20:
            continue
        d = loaded(folder, c["key"])
        x, z = d["x"], d["z"]
        y = len(d["y"]) // 2
        field = -6.25 * d["gas"][:, y - 1 : y + 1].mean(1)
        assert (
            abs(
                field.max()
                - next(r for r in tracks["base"] if r["x"] == c["x"])["volts"]
            )
            < 0.02
        )
        keep = (x >= -9.5) & (x <= 12.7)
        use = z <= 7.8
        plot = contourpy.contour_generator(x=x[keep], y=z[use], z=field[use][:, keep])
        paths = []
        for v in range(50, 551, 50):
            for piece in plot.lines(v):
                paths.append(dict(v=v, points=piece.round(3).tolist()))
        result.append(dict(x=c["x"], lines=paths))
    return result


def kinetics(c, data):
    assert json.loads(str(data["config"])) == c
    sites, events, counts = [data[k] for k in ("sites", "returns", "counts")]
    m, rho, lo, hi = bootstrap(events, sites, c["seed"])
    assert np.all(events.sum(2) <= counts[:, :, 3])
    n = counts.shape[0] * counts.shape[1]
    assert np.all(counts[:, :, 9] == 0) and counts[:, :, 10].max() < 1e-6
    # The curved conductor uses equal numbers of launches per angular bin.
    # Area-weight the resulting per-site averages rather than counting records.
    w = data["weights"] if "weights" in data else np.full(len(sites), 1 / len(sites))
    assert abs(w.sum() - 1) < 1.0e-7
    masses = np.bincount(sites, w)
    mean = w @ counts.mean(0)
    returned = masses @ m.sum(1)
    assert abs(returned - w @ events.sum(2).mean(0)) < 1e-7
    prob = survival(events, sites, gammas=(0.03,), steps=6)[0]
    name = c["group"]
    t = float(c["label"][6:]) / 1000 if name == "leak" else c.get("elapsed")
    total = c["q"] * (1 + c.get("ratio", 0) * (1.12 + 4 * c["x"]) / 16)
    if c.get("fixed"):
        assert abs(total - 95) < 1.0e-6
    return dict(
        group=name,
        id=c["id"],
        label=c["label"],
        x=c["x"],
        p=c["p"],
        q=c["q"],
        total=total,
        t=t,
        ratio=c.get("ratio", 0.0),
        stage=c.get("stage", -1),
        board=c.get("plate", ""),
        whole=c.get("whole", False),
        fixed=c.get("fixed", False),
        from_metal=name == "opposite" or c.get("from_metal", False),
        area_mm2=float(data["surface"])
        if "surface" in data
        else len(sites) * (0.125 if c["label"] == "fine" else 0.2) ** 2,
        rows=c["rows"],
        cols=c["cols"],
        mode=c["mode"],
        share=c["share"],
        kt=c["kt"],
        cut=c["cutoff"],
        flip=c["flip"],
        seed=c["seed"],
        n=n,
        reps=counts.shape[0],
        ns=NS * c["stop"],
        rho=rho,
        low=lo,
        high=hi,
        ions=mean[3],
        back=returned,
        events=mean[5],
        six=masses @ prob[:, -1],
        at_best=prob[:, -1].max(),
        stuck=mean[8] / (1 + mean[3]),
        late=counts[:, :, 26].max(),
        error=counts[:, :, 10].max(),
    )


def decay(folder):
    raw = {}
    table = []
    for label in ["moving", "refined", "expanded"]:
        rows = json.loads((folder / ("patch-" + label + ".json")).read_text())
        raw[label] = rows
        for r in rows:
            table.append(
                dict(
                    mesh=label,
                    centre_mm=r["x"],
                    contact_mm=["0", ".5", "inf"][r["contact"]],
                    scaled_ms_per_mm=r["t"],
                    runoff_mm2=r["extra"],
                    left_pC=r["Q"][0],
                    left2_pC=r["Q"][1],
                    patch_pC=r["local"][0],
                    patch2_pC=r["local"][1],
                    energy_nJ=r["energy"][0],
                    cross_nJ=r["energy"][1],
                    continuation_nJ=r["energy"][2],
                    **{
                        f"peak_{j}_pct_V": v
                        for j, v in zip((-20, -5, 0, 5, 20, 100), r["peaks"])
                    },
                )
            )
    csvfile("patch-moving", table)
    return raw


def compile_report(folder):
    tracks = geometry(folder)
    paths = lines(folder, tracks)
    dynamics = decay(folder)
    write("patch-fields", dict(tracks=tracks, paths=paths, **dynamics))
    pace = [
        r
        for name in BOARDS
        for r in json.loads((folder / ("pace-" + name + ".json")).read_text())
    ]
    for sample in pace:
        sample["epsilon"] = BOARDS[sample["label"]].epsilon if sample["film"] else None
    write("patch-speed", pace)
    csvfile("patch-speed", pace)
    rows = []
    for group in SERIES:
        for c in settings(group):
            with np.load(path(folder, c)) as data:
                rows.append(kinetics(c, data))
        print(group, len(rows), sum(r["n"] for r in rows), flush=True)
    for c in (r for r in rows if r["group"] == "fair" and r["id"] < 2):
        kind, exponent = ("volts", 1) if c["id"] == 0 else ("nJ", 2)

        def get(x):
            return next(v[kind] for v in tracks["base"] if v["x"] == x)

        assert abs(get(2) * (c["q"] / 100) ** exponent - get(0)) < 1.0e-5
    csvfile("patch-gas", rows)
    write("patch-gas", rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    compile_report(**vars(parser.parse_args()))
