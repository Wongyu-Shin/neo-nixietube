"""Reproduction data for the upright vessel. No measured light or flow claimed."""

from dataclasses import asdict, replace
from math import pi
from pathlib import Path
import json
import numpy as np
from . import save
from .wire import standard
from .column import (
    BODY,
    F,
    C,
    L,
    HARMONICS,
    fit,
    drag,
    cycle,
    critical,
    coupled,
    loads,
    supply,
    equilibrium,
    power_for,
)
from .swirl import Liquid, Domain, Saddle, model
from .meniscus import Pool, Glass
from .swirlcheck import sheet

PROGRAMS = [(5, 4, 4), (10, 4, 4), (15, 3, 6), (20, 2, 6)]
MASS = BODY.rho * pi * (BODY.radius * 0.001) ** 2 * (BODY.height - BODY.radius / 3)
# Full precision for each cycle is in the data download. Positions in mm.


def brief(u):
    return dict(
        low=min(u["omega"]),
        high=max(u["omega"]),
        lowH=min(u["edge"]),
        highH=max(u["edge"]),
        edge=u["delta"],
        middle=u["sag"],
        joule=u["joule"],
        W=u["wire"],
    )


def cases(b, p):
    v = []
    data = []
    for i, (heat, on, off) in enumerate(PROGRAMS):
        rms = np.sqrt(heat / (4 * C.R))
        q = supply(C, L, p, F, rms)
        u = cycle(b, p, heat, F, on, off, dt=1 / 24)
        for j, t in enumerate(u["t"]):
            data.append(
                [
                    i,
                    heat,
                    on,
                    off,
                    t,
                    int(t < on),
                    *[u[k][j] for k in ["omega", "center", "edge", "angle"]],
                ]
            )
        keep = np.r_[0, np.arange(2, len(u["x"]) - 1, 4), len(u["x"]) - 1]
        heights = np.column_stack([u["center"], u["y"][:, keep], u["edge"]])
        # For the browser the trace has eight samples per second. The exact
        # solver is evaluated at 24/s for the moving glass reflection film.
        v.append(
            dict(
                peak=heat,
                on=on,
                off=off,
                A=rms,
                V=q["voltage"],
                VA=q["VA"],
                tau=q["torque"] * 1e6,
                work=u["work"] * 1.0e6,
                **brief(u),
                t=u["t"][::3],
                speed=u["omega"][::3],
                theta=u["angle"][::3],
                radii=np.r_[0, u["x"][keep], BODY.radius],
                line=heights[::3],
            )
        )
    sheet("cycles", "case copper_on_W on_s off_s t_s on rad_s center_mm edge_mm angle_deg", data)
    return v


def bounds(b, p):
    rows = []

    def run(key, value, coil=C, body=b, series=p, **kw):
        u = cycle(body, series, 15, F, 3, 6, dt=0.15, coil=coil, **kw)
        d = brief(u)
        d.update(variation=key, value=value)
        rows.append(d)

    run("reference", 0.0)
    for ratio in [0.5, 0.75, 1.25, 1.5, 2.0]:
        run("drag", ratio, ratio=ratio)
    for shape in ["wall", "core"]:
        run("profile", shape, shape=shape)
    for sigma in [0.45, 0.62, 0.72]:
        run("surface_N_m", sigma, glass=Glass(sigma=sigma))
    for angle in [102.0, 112.0, 131.0, 139.0]:
        run("recede_deg", angle, glass=Glass(recede=angle))
    for angle in [134.0, 157.0]:
        run("advance_deg", angle, glass=Glass(advance=angle))
    # A separate fluoropolymer experiment. Neither permeability nor the
    # electrification of a coated, evacuated interior is known.
    run("Teflon_AF", "thin", glass=Glass(advance=161.2, recede=144.4))
    # Do not compare a coarse mesh to the reference as a material effect.
    for label, values in [
        ("radius_mm", [7.0, 8.0, 8.5, 9.0, 9.5, 10.0]),
        ("height_mm", [18.0, 19.0, 21.0, 23.0, 25.0]),
        ("recess_mm", [1.0, 2.0, 3.0, 4.0]),
    ]:
        for v in values:
            liquid = BODY
            coil = C
            if label == "radius_mm":
                liquid = Liquid(radius=v, height=BODY.height, roundbase=v)
            if label == "height_mm":
                liquid = replace(BODY, height=v)
            if label == "recess_mm":
                coil = replace(C, top=C.top - v)
            q, w = coupled(coil, liquid, nr=18)
            run(label, v, coil, q, w)
    for u in rows:
        if abs(u["edge"]) < 1.0e-6:
            u["edge"] = 0.0
    keys = list(rows[0])
    sheet("spin-bounds", " ".join(keys), [[v[k] for k in keys] for v in rows])
    return rows


def operating(b, p):
    pool = Pool()
    drop = critical(pool)
    mill = critical(pool, 1.0)
    points = []
    for Hz in (50, 150, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 7500):
        q = equilibrium(C, b, p, copper=10.0, f=Hz)
        points.append(
            [
                Hz,
                q["speed"],
                q["voltage"],
                q["torque"] * 1.0e6,
                q["metal"],
                power_for(b, p, drop, Hz),
                power_for(b, p, mill, Hz),
            ]
        )
    sheet(
        "rotation",
        "Hz nominal_rad_s Vrms_per_phase torque_uNm W_to_metal minimum_wire_W first_mm_W",
        points,
    )
    years = fit()
    sheet(
        "spin-check",
        "field_mT calculated_rad_s reference_rad_s fit cf Re",
        [
            [
                x,
                years["predicted"][i],
                years["observed"][i],
                int(i in years["train"]),
                years["measuredCf"][i],
                years["Re"][i],
            ]
            for i, x in enumerate(years["field"])
        ],
    )
    return dict(frequency=points, move=drop, one=mill)


def shapes(b, p):
    # A frozen re-mesh at the extreme shapes; no electromagnetic pressure
    # feedback is silently folded into the nominal motion.
    u = cycle(b, p, 15.0, F, 3.0, 6.0)
    rows = []
    for n in (12, 18, 24):
        b0, p0 = coupled(nr=n)
        t0 = loads(p0, F, 1.0)[0]
        for j in [0, 30]:
            x = np.r_[0.0, u["x"], BODY.radius]
            y = np.r_[u["center"][j], u["y"][j], u["edge"][j]]
            assert abs(u["t"][j] - j * 0.1) < 1.0e-8
            r = replace(BODY, height=BODY.height + 2 * BODY.radius / n)
            q, m = coupled(
                liquid=r, nr=n, shape=lambda R, Z: Z * 1000 <= BODY.height + np.interp(R * 1000, x, y)
            )
            v = loads(m, F, 1.0)[0]
            rows.append([n, u["t"][j], q.mass * 1000, q.inertia, v * 1e6, (v / t0 - 1) * 100])
    sheet("spin-shape", "grid time_s mass_g inertia_kg_m2 uNm_per_A2 percent_change", rows)
    return rows


def sweep():
    records = []
    for r in (9.0, 11.0, 12.0, 14.0, 18.0, 23.0):
        for ratio in (1.6, 2.0, 2.5):
            H = r * ratio
            liq = Liquid(radius=r, height=H, roundbase=r)
            A = r + 3.5
            width = round(0.57 * A)
            c = replace(
                C,
                radius=A,
                depth=round(A * 0.9),
                width=width,
                top=H - 5,
                height=1.3 * A,
                span=2 * A - width - 2,
                corner=1.5,
                turns=int(round(A * 0.9) * width / 0.57**2),
            )
            b, p = coupled(c, liq, 10, (1, -3, 5), q=2, n=6, steps=5)
            f = np.arange(300.0, 5500.0, 100.0)
            t, w = loads(p, f, np.sqrt(5 / (4 * c.R)))
            i = np.argmax(t)
            k, _ = drag(liq, cf=0.01)
            omega = np.sqrt(t[i] / k)
            pool = Pool(Glass(radius=r))
            start = pool.solve(0.0, s=pool.R)["edge"]
            v = pool.solve(omega, pin=start)
            records.append([r, H, b.mass * 1e3, f[i], w[i], omega, max(0.0, v["edge"] - start)])
    sheet("spin-size", "radius_mm height_mm mass_g Hz W_to_metal rad_s edge_mm", records)
    return records


def compare():
    rows = []
    for mounting in [
        C,
        Saddle(top=C.top),
        Saddle(radius=12.5, depth=10.8, height=17, width=6.0, half=29.0, top=C.top, turns=180),
    ]:
        if isinstance(mounting, Saddle):
            b = Domain(BODY, 18)
            p = model(b, mounting, HARMONICS)
            name = "saddle"
        else:
            b, p = coupled(nr=18)
            name = "flat"
        q = loads(p, F, np.sqrt(5 / (4 * mounting.R)))
        rows.append(
            [
                name,
                mounting.turns,
                mounting.R,
                mounting.length,
                mounting.fill,
                mounting.margin,
                q[0] * 1e6,
                q[1],
            ]
        )
    sheet("spin-coils", "type turns ohms m fill space_mm uNm_at_5W W_to_metal", rows)
    return rows


def film(directory, n=30):
    b, p = coupled(nr=n)
    u = cycle(b, p, 15.0, F, 3.0, 6.0, dt=1 / 24)
    data = dict(
        x=np.r_[0.0, u["x"], BODY.radius].tolist(),
        profiles=np.column_stack((u["center"], u["y"], u["edge"]))[:-1].tolist(),
    )
    (Path(directory) / "film.json").write_text(json.dumps(data))


def main():
    b, p = coupled(nr=30)
    check = fit()
    check["train"] = check["train"].tolist()
    info = dict(
        geometry=asdict(C),
        body=asdict(BODY),
        R=C.R,
        m=C.length,
        fill=C.fill,
        mass=MASS,
        transient=cases(b, p),
        fit=check,
        Hz=F,
        L_uH=L * 1.0e6,
        sensitivity=bounds(b, p),
        slices=shapes(b, p),
        candidates=compare(),
        scan=sweep(),
        **operating(b, p),
    )
    save("column", standard(info))
    print("profiles", [(a["peak"], round(a["edge"], 4), round(a["V"], 3)) for a in info["transient"]])
    print("slices", info["slices"][-2:])


if __name__ == "__main__":
    main()
