"""Rebuild the motion measurements and discrimination study from source films."""

from dataclasses import asdict
from pathlib import Path
import argparse
import csv
import json
import numpy as np

from . import bowl_controls as controls, bowl_trace as trace
from .bowl_sources import FILES, SIZES, fetch, steps
from .bowl_volume import optical
from .bowl_energy import compare, observed
from .bowl_switch import design
from .bowl_reader import estimate, perturb
from .bowl_camera import compare_noise
from .bowl_net import deck, probe

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "web/app/gallium/bowl"
LAB = ROOT / "web/public/lab"


def plain(a):
    if isinstance(a, np.ndarray):
        return a.tolist()
    if isinstance(a, np.generic):
        return a.item()
    raise TypeError(type(a))


def clean(obj):
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [clean(v) for v in obj]
    if isinstance(obj, np.ndarray):
        return clean(obj.tolist())
    if isinstance(obj, (np.floating, float)):
        return round(float(obj), 9)
    if isinstance(obj, np.generic):
        return obj.item()
    return obj


def save(name, d):
    APP.mkdir(exist_ok=True, parents=True)
    (APP / (name + ".json")).write_text(
        json.dumps(clean(d), default=plain, allow_nan=False, separators=(",", ":"))
        + "\n"
    )


def table(name, rows):
    LAB.mkdir(exist_ok=True, parents=True)
    with (LAB / ("metal-bowl-" + name + ".csv")).open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys(), lineterminator="\n")
        w.writeheader()
        w.writerows(clean(rows))


def controls_report(root):
    withdrawal = {}
    for k in [81, 91]:
        r = controls.withdrawal(root, k)
        withdrawal[str(k)] = dict(
            data=r,
            clear=[controls.run_list(g > 3, 5) for g in r[:, 3:].T],
            peak=r[:, :3].max(0),
        )
    levels, strokes = controls.reservoir(root)
    channel, pauses = controls.channel(root)
    data, bounce = controls.strike(root)
    save(
        "controls",
        dict(
            withdrawal=withdrawal,
            levels=levels,
            strokes=strokes,
            channel=channel,
            pauses=pauses,
            strike=data,
            bounce=bounce,
        ),
    )
    rows = []
    for k, values in [
        (81, withdrawal["81"]["data"][:, [1, 4]]),
        (82, levels[:, [1]]),
        (91, withdrawal["91"]["data"][:, [1, 4]]),
        (94, channel),
    ]:
        for i, v in enumerate(values):
            width, gap = v if k in (81, 91) else ("", "")
            rows.append(
                dict(
                    clip=k,
                    frame=i,
                    near_line_px=width,
                    bright_px=gap,
                    red_contrast=v[0] if k == 82 else "",
                    center_x_px=v[0] if k == 94 else "",
                    span_px=v[1] if k == 94 else "",
                )
            )
    table("controls", rows)
    rows = []
    for v in data:
        i, t, top, w, h, x, y, vol, area, gap = v
        rows.append(
            dict(
                frame=int(i),
                tick=steps(int(i)) - 3080,
                ms=t,
                top_px=top,
                max_width_px=w,
                height_px=h,
                axis_x_px=x,
                axis_y_px=y,
                radial_volume_px3=vol,
                area_px2=area,
                bright_px=gap,
            )
        )
    table("flight", rows)
    table(
        "strike",
        [
            dict(cut=b["cut"], stage=stage, **it)
            for b in bounce["cases"]
            for stage in ("down", "up")
            for it in b[stage]
        ],
    )


def scan(root):
    a, bg, clock = trace.load(root)
    fit = [
        trace.fit_wall(bg, *v) for v in [(200, 765), (280, 716), (320, 650), (400, 590)]
    ]
    wall = fit[0]
    rows = trace.extract(a, bg, wall, *trace.CUTS[1])
    x, s, peaks = observed(rows, wall)
    shapes, checks = optical(rows, wall, s)
    data = []
    for i, d in enumerate(rows[27:], 27):
        q = checks[i - 27]
        data.append(
            dict(
                i=i,
                tick=int(steps(i) - 418),
                ms=d["ms"],
                deg=d["phi"],
                axis=d["axis"],
                area=d["plane"],
                horizontal=d["horizontal"],
                radius_px=d["length"],
                circle_rms_px=d["rms"],
                lower=d["foot"][0],
                upper=d["foot"][1],
                raw_ul=d["volume"] / wall.ppm**3,
                scale=shapes[i - 27]["depth"],
                volume_ul=q["volume"],
                reach_mm=q["wall"],
                half_depth_mm=q["depth"],
                x_mm=q["center"][0],
                up_mm=q["center"][2],
            )
        )
    variants = []
    for arc in fit[:2]:
        for cut, ceiling in trace.CUTS:
            for depth in [6, 11]:
                tmp = (
                    rows
                    if (arc is wall and cut == 40 and depth == 6)
                    else trace.extract(a, bg, arc, cut, ceiling, depth)
                )
                p, cfg, pk = observed(tmp, arc)
                right, left = (
                    np.array([d["foot"][1] for d in tmp[57:62]]),
                    np.array([d["foot"][0] for d in tmp[57:62]]),
                )
                variants.append(
                    dict(
                        cut=cut,
                        ceiling=ceiling,
                        depth=depth,
                        span=arc.radius,
                        volume=cfg.vol_ul,
                        len=cfg.len_mm,
                        first_deg=pk[0][1],
                        second_deg=pk[1][1],
                        ms=pk[1][0] - pk[0][0],
                        ref=cfg.ref,
                        right_deg=np.ptp(right),
                        left_deg=np.ptp(left),
                        largest_deg=np.max(abs(p[27:] - x[27:])),
                    )
                )
    save("shapes", dict(rays=96, ul=s.vol_ul, forms=shapes))
    table("roll", data)
    table("variants", variants)
    save(
        "arc",
        dict(
            points=data,
            clock=clock,
            wall=[asdict(q) for q in fit],
            trials=variants,
            ppm=wall.ppm,
        ),
    )
    return rows, wall


def coupled(rows, wall, spice):
    comp, s, par = compare(rows, wall)
    d = design(s, par, wall)
    resp = estimate(s, par, d)
    cases = perturb(s, par, d, resp)
    mc = compare_noise(s, par, resp, d)
    verify = [
        probe(s, par, eta, cap, delay, spice)
        for eta, cap, delay in [
            (0.1, 1.0, d["delay"]),
            (0.01, 10.0, d["delay"]),
            (1.0, 0.1, d["delay"]),
            (0.1, 1.0, resp["opt"]["mix"]),
        ]
    ]
    (LAB / "metal-bowl-twin.cir").write_text(deck(s, par, 0.1, 1.0, d["delay"]))
    save("model", comp)
    save("twin", dict(**d, spice=verify))
    save("camera", dict(**resp, cases=cases, mc=mc))
    table(
        "laws",
        [
            dict(
                case=r["case"],
                law=r["law"],
                last_train=r["until"],
                speed=r["pars"][0],
                spring=r["pars"][1],
                rate=r["pars"][2],
                distance=r["pars"][3],
                bound=r["atBound"],
                train_deg=r["train"],
                test_deg=r["test"],
                worst_deg=r["largest"],
            )
            for r in comp["variants"]
        ],
    )
    table(
        "switch",
        [
            dict(
                delay_ms=r["at"],
                eta=r["eta"],
                peak_arc_px=r["peak"],
                at_ms=r["when"],
                load_nJ=r["nJ"],
                energy_error_nJ=r["residual"],
                **{f"after_{j * 2}_ms_px": a for j, a in enumerate(r["after"], 1)},
            )
            for r in d["test"]
        ],
    )
    table(
        "split",
        [
            dict(
                eta=h["eta"],
                closed=h["closed"],
                ms=i,
                angle_deg=angle,
                mm_s=h["speed"][i],
                relative_px=h["px"][i],
                port_V=h["voltage"][i],
                stored_nJ=h["stored"][i],
                mechanical_nJ=h["energy"][0, i],
                leak_nJ=h["energy"][1, i],
                load_nJ=h["energy"][2, i],
            )
            for h in d["examples"]
            for i, angle in enumerate(h["theta"])
        ],
    )
    table(
        "camera",
        [
            dict(
                at_ms=r["at"],
                mode=f["mode"],
                ms=t,
                weight=f["wt"][i],
                open_px=r["open"][i],
                template_px=r["sensitivity"][i],
            )
            for r in resp["results"]
            for f in r["filters"]
            for i, t in enumerate(resp["offsets"])
        ],
    )
    table(
        "noise",
        [
            dict(
                at_ms=r["at"],
                eta=r["eta"],
                stress=r["stress"],
                n=r["n"],
                method=resp["results"][0]["filters"][j]["mode"],
                **f,
            )
            for r in mc
            for j, f in enumerate(r["stats"])
        ],
    )
    for at in sorted({r["at"] for r in cases}):
        row = next(r for r in resp["results"] if r["at"] == at)
        diff = next(r["diff"] for r in cases if r["change"] == "slow" and r["at"] == at)
        table(
            "pair-" + str(at),
            [
                dict(relative_ms=t, reference_px=x, loaded_px=x + dx)
                for t, x, dx in zip(resp["offsets"], row["open"], diff, strict=True)
            ],
        )


def main(root, download, spice):
    for k in FILES:
        fetch(root, k, download)
    save(
        "sources",
        {
            k: dict(name=n, article=j, download=h, sha=a, dimensions=SIZES.get(k))
            for k, (n, j, h, a) in FILES.items()
        },
    )
    controls_report(root)
    rows, wall = scan(root)
    coupled(rows, wall, spice)
    print(
        "Six ACS controls, curved track, conserved meshes, passive models, switched readout and SPICE checks rebuilt."
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--download", action="store_true")
    p.add_argument("--spice", default="ngspice")
    args = p.parse_args()
    main(args.folder, args.download, args.spice)
