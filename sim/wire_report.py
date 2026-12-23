"""One ledger for the layout screen and one for the loaded transport tests.

Light maps share an absolute scale. Their blur and 8-bit tone curve are
for display only. The CSV tables come from the raw scored light.
"""

from dataclasses import replace, asdict
from pathlib import Path
import argparse
import csv
import json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.interpolate import RegularGridInterpolator
import shapely

from .electron import WEB, LAB
from .wire_trace import glyphs, local
from .wire_trials import serial
from .wire_view import Cloud
from . import wire_trials as trials, wire_runs as runs

SCREEN = "screening digits checks rail retainer guarded".split()
STUDIES = "progression small adapt finale offsets variables refine lowest contact tuning compensated widths levels cross".split()


def save(name, rows):
    path = LAB / f"p10-comb-{name}.csv"
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rows[0])
        w.writeheader()
        w.writerows(rows)


def output(name, items):
    (WEB / f"comb-{name}.json").write_text(
        json.dumps(items, default=serial, separators=(",", ":"), allow_nan=False) + "\n"
    )


def static(folder):
    raw = []
    selected = []
    views = []
    for kind in SCREEN:
        for i, (a, digits, pressures, n) in enumerate(getattr(trials, kind)()):
            for digit in digits:
                for p in pressures:
                    key = f"{kind}-{i:02d}-{digit}-{p}"
                    f = folder / f"wire-{key}.json"
                    e = json.loads(f.read_text())
                    m = e["measure"]
                    if m["n"] != n:
                        raise ValueError(key)
                    raw.append(
                        dict(
                            study=kind,
                            key=key,
                            d=digit,
                            torr=p,
                            **asdict(a),
                            n=n,
                            seed=e["config"]["seed"],
                            score=m["match"],
                            coverage=m["covered"],
                            core_lm_A=m["core"],
                            se=m["sem"],
                            total_lm_A=m["visible"],
                            W=e["power"]["active"],
                            events=m["events"],
                            ion=m["ion"],
                            returnFraction=m["returned"],
                            retainer=m["retainer"],
                            late=m["late"],
                            max_eV_error=m["error"],
                            fieldResidual_V=e["field"]["residual"],
                        )
                    )
                    if kind == "screening":
                        selected.append(
                            dict(
                                count=a.count,
                                pitch=a.pitch,
                                vertical=a.vertical,
                                torr=p,
                                match=m["match"],
                                covered=m["covered"],
                                power=e["power"]["active"],
                                core=m["core"],
                            )
                        )
                    if kind not in ("rail", "guarded") or p != 12:
                        continue
                    c = Cloud.load(f)
                    for variant in (
                        ["bare", "aperture", "source"]
                        if kind == "rail"
                        else ["ground", "clear"]
                    ):
                        test = (
                            c
                            if variant != "clear"
                            else replace(c, layout=replace(c.layout, lip=0.0))
                        )
                        for angle in (-25, -15, 0, 15, 25):
                            v = test.project(0, angle)
                            r, _ = v.capture(
                                aperture=15.2 if variant == "aperture" else 100.0,
                                coat=14.25 if variant == "source" else 100.0,
                            )
                            views.append(
                                dict(
                                    variant=variant,
                                    digit=digit,
                                    angle=angle,
                                    match=r["match"],
                                    covered=r["covered"],
                                    spill=r["spill"],
                                    core=r["core"],
                                    total=r["total"],
                                )
                            )
    output(
        "screen",
        dict(count=len(raw), n=sum(r["n"] for r in raw), options=selected, views=views),
    )
    save("screen", raw)
    save("masks", views)
    print(len(raw), sum(r["n"] for r in raw), flush=True)


def project(c, amp, ax=0, ay=0):
    v = c.project(ax, ay)
    r, _ = v.capture()
    d = c.digit
    leak = []
    for j, g in enumerate(glyphs()):
        if j == d:
            continue
        shapely.prepare(g)
        x = v.x - (c.layout.spacing - 12) * (j % 5 - 2)
        l, b, h, t = g.bounds
        mask = (x >= l) & (x <= h) & (v.y >= b) & (v.y <= t)
        f = shapely.intersects_xy(g, x[mask], v.y[mask])
        leak.append((v.flux[mask][f].sum(), j))
    high, wrong = max(leak)
    return dict(
        d=d,
        ax=ax,
        ay=ay,
        match=r["match"],
        covered=r["covered"],
        spill=r["spill"],
        wrong=wrong,
        other=high / r["total"] if r["total"] else 0.0,
        cd=amp * r["core"] / (8 * np.pi * glyphs()[d].area),
    )


def map_light(v, amp):
    center = local(v.scene.digit)
    bounds = ((-9, 9), (-14.4, 14.4))
    m = np.histogram2d(
        v.y - center[1],
        v.x - center[0] - v.scene.offset,
        bins=(180, 288),
        range=bounds,
        weights=v.flux,
    )[0]
    # Fixed viewing scale in every tile. Pixel 0.1 mm, sigma 0.15 mm.
    L = gaussian_filter(m[::-1], 1.5, mode="constant") * amp / (8 * np.pi * 0.01)
    x = np.clip(np.log1p(L / 0.05) / np.log(201.0), 0.0, 1.0)
    palette = np.array(
        [
            [10, 16, 25],
            [47, 34, 56],
            [136, 45, 52],
            [243, 97, 48],
            [255, 182, 99],
            [255, 250, 211],
        ]
    )
    return (
        np.stack([np.interp(x, np.linspace(0, 1, 6), col) for col in palette.T], axis=2)
        .round()
        .astype("u1")
    )


def save_maps(name, maps):
    # Arrange four across to stay under typical mobile texture limits.
    while len(maps) % 4:
        maps.append(np.zeros_like(maps[0]))
    a = np.array(maps)
    h, w = a.shape[1:3]
    sheet = a.reshape(-1, 4, h, w, 3).transpose(0, 2, 1, 3, 4).reshape(-1, 4 * w, 3)
    Image.fromarray(sheet).save(LAB / f"p10-comb-{name}.png", compress_level=9)


def whole(entry, name):
    b = entry["config"]["beam"]
    a = b["layout"]
    f = entry["records"][-1]
    p = f["field"]
    amp = b["current"]
    return dict(
        key=name,
        d=b["digit"],
        h=a["h"],
        volt=a["volt"],
        loss=a.get("loss", 0.0),
        bias=a["bias"],
        guard=a.get("guard", 0.0),
        glass=a.get("glass", 0.0),
        wall=a["wall"],
        torr=b["torr"],
        current=amp,
        count=a["count"],
        pitch=a["pitch"],
        gap=a["gap"],
        coverage=f["covered"],
        match=f["match"],
        spill=f["spill"],
        cd=f["cd"],
        core=f["core"],
        cdSE=f["sem"] * amp / (8 * np.pi * glyphs()[b["digit"]].area),
        ma=amp * f["hits"][0] / 1000.0,
        ne=f["ne"],
        ni=f["ni"],
        mn=p["inMin"],
        mx=p["inMax"],
        rms=p["rms"],
        err=p["linf"],
        born=f["birth"],
        ion=f["estimated"] / f["n"],
        n=f["n"],
        actual=f["trials"],
        coreMC=f["analog"],
        start=sum(entry["config"]["sizes"]),
        hits=f["hits"],
        face=f["face"],
        rear=f["rear"],
        side=f["side"],
        p10=f["p10"],
        p90=f["p90"],
    )


def plot_cut(folder, name, b):
    x0 = b.layout.groups[b.digit % 5]
    x = np.linspace(x0 - 5.4, x0 + 5.4, 540)
    z = np.linspace(1.3, -0.6, 95)
    with np.load(runs.location(folder, name).with_suffix(".npz")) as u:
        y = float(u["y"])
        f = np.stack(
            [
                RegularGridInterpolator(
                    (u["z"], u["x"]), u[k], bounds_error=False, fill_value=np.nan
                )((z[:, None], x[None, :]))
                for k in ("base", "change")
            ]
        )
    values = [f.sum(0), f[1]]
    limits = [(-0.5, 21.0), (-2.0, 0.0)]
    palettes = [
        [[10, 20, 34], [29, 69, 105], [47, 161, 168], [238, 175, 86], [255, 249, 205]],
        [[63, 214, 253], [49, 148, 194], [39, 87, 150], [32, 49, 85], [10, 20, 34]],
    ]
    tiles = []
    for v, (lo, hi), colors in zip(values, limits, palettes):
        points = np.linspace(lo, hi, len(colors))
        rgb = np.stack([np.interp(v, points, c) for c in np.array(colors).T], axis=-1)
        rgb[~np.isfinite(v)] = [9, 10, 13]
        tiles.append(np.round(rgb).astype("u1"))
    return y, np.vstack(tiles)


def ledger(folder, sets, draw=True, suffix=""):
    records = []
    angles = []
    index = []
    history = []
    tasks = []
    photos = []
    cuts = []
    for study in sets:
        for slug, b, sizes in getattr(runs, study)():
            name = f"{study}-{slug}"
            file = runs.location(folder, name)
            entry = json.loads(file.read_text())
            if entry["config"]["sizes"] != list(sizes):
                raise ValueError(f"different path count {name}")
            param = entry["config"]["beam"].copy()
            layout = asdict(runs.Layout(**param.pop("layout")))
            if asdict(b) != dict(layout=layout, **param):
                raise ValueError(f"different configuration {name}")
            item = whole(entry, name)
            if study == "balance":
                item.update({k: entry["base"][k] for k in ("meV", "left", "K")})
            records.append(
                dict(
                    study=study,
                    **{k: v for k, v in item.items() if k != "hits"},
                    **dict(
                        zip(
                            ("plates", "filament", "exit", "late", "screen"),
                            item["hits"],
                        )
                    ),
                    **{k: v for k, v in layout.items() if k not in item},
                    **{k: v for k, v in param.items() if k not in item},
                    mix=entry["config"].get("mix", 0.48),
                )
            )
            tasks.extend(
                dict(
                    key=name,
                    passNo=j + 1,
                    **{
                        k: v
                        for k, v in s.items()
                        if k not in ["hits", "field", "residual"]
                    },
                    timeError=s["residual"],
                    **dict(
                        zip(("plates", "filament", "exit", "late", "screen"), s["hits"])
                    ),
                    **s["field"],
                )
                for j, s in enumerate(entry["records"])
            )
            item["tile"] = -1
            if not draw and study == "verify":
                _, _, c = runs.resolve(folder, name)
                for ax in (0, -25, 25):
                    for ay in (0, -25, 25):
                        angles.append(
                            dict(
                                study=slug.split("-")[0],
                                **project(c, b.current, ax, ay),
                            )
                        )
            if not draw and study in ("stress", "balance"):
                _, _, c = runs.resolve(folder, name)
                item["tile"] = len(photos)
                photos.append(map_light(c.project(), b.current))
            if draw and (
                study
                in (
                    "cross",
                    "progression",
                    "lowest",
                    "levels",
                    "compensated",
                    "tuning",
                    "finale",
                )
                or (study == "variables" and b.digit == 6)
                or (study == "widths" and b.layout.gap == 0.8)
                or (study == "contact" and b.current == 750)
            ):
                _, _, c = runs.resolve(folder, name)
                item["tile"] = len(photos)
                photos.append(map_light(c.project(), b.current))
                if study in ("cross", "finale"):
                    for ax in (0, -25, 25):
                        for ay in (0, -25, 25):
                            angles.append(
                                dict(study=study, **project(c, b.current, ax, ay))
                            )
                    if study == "cross":
                        y, image = plot_cut(folder, name, b)
                        cuts.append(image)
                        history.append(
                            dict(
                                d=b.digit,
                                cut=len(cuts) - 1,
                                y=y,
                                records=entry["records"],
                            )
                        )
            index.append(item)

    def audit(r):
        return max(
            abs(
                x["plates"]
                + x["filament"]
                + x["exit"]
                + x["late"]
                + x["screen"]
                - 1
                - x["birth"] / x["n"]
            )
            for x in r
        )

    check = dict(
        n=sum(v["n"] for v in tasks),
        groups=len(records),
        loops=len(tasks),
        balance=audit(tasks),
        energy=max(v["energy"] for v in tasks),
        residence=max(t["timeError"] for t in tasks),
        wall=max(t["residual"] for t in tasks),
    )
    if check["balance"] > 1.0e-10:
        raise ArithmeticError("family balance")
    save("cases" + suffix, records)
    save("history" + suffix, tasks)
    if draw:
        save_maps("front", photos)
        save_maps("potential", cuts)
        save("angles", angles)
    elif photos:
        save_maps("front" + suffix, photos)
    if angles and not draw:
        save("angles" + suffix, angles)
    output(
        "gas" + suffix,
        dict(
            index=index,
            angles=angles,
            history=history,
            check=check,
            maps=len(photos),
            cuts=len(cuts),
        ),
    )
    print(check, flush=True)


def details(geometry):
    from cad.hot_panel import guard, backplate, rows
    from cad.folio import svg_path
    from cad.comb_card import geometry as faces

    a = runs.instrument()
    check = json.loads((geometry / "comb-check.json").read_text())
    f = faces()
    data = dict(
        layout=asdict(a),
        symbols=[svg_path(g) for g in f],
        areas=[g.area for g in f],
        rows=[svg_path(v) for v in rows(a.spacing)],
        support=svg_path(guard(a)),
        back=svg_path(backplate()),
        centers=a.centers,
        solve=a.domain()[1].size,
        check=check,
    )
    output("cad", data)


def tilted(folder):
    data = []
    for d in range(10):
        b, _, c = runs.resolve(folder, f"cross-{d}")
        for ax in (-25, 0, 25):
            for ay in (-25, 0, 25):
                data.append(map_light(c.project(ax, ay), b.current))
    save_maps("views", data)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("geometry", type=Path)
    p.add_argument("which", nargs="*")
    arg = p.parse_args()
    for kind in arg.which or ["screen", "core", "stress", "balance", "verify"]:
        if kind == "screen":
            static(arg.folder)
        elif kind == "core":
            tilted(arg.folder)
            details(arg.geometry)
            ledger(arg.folder, STUDIES)
        elif kind == "stress":
            ledger(arg.folder, ["stress"], draw=False, suffix="-stress")
        elif kind == "balance":
            ledger(arg.folder, ["balance"], draw=False, suffix="-balance")
        elif kind == "verify":
            ledger(arg.folder, ["verify"], draw=False, suffix="-verify")
        else:
            raise ValueError(kind)


if __name__ == "__main__":
    main()
