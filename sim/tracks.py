"""Track possible avalanches beyond the centre plane.

Use the full electric potential with mobile surface charge on connected or
floating residues. Seed possible trajectories over the *entire* exposed
footprint on one side of the symmetry plane. No field due to pickup pads,
external bias, space charge, photons or later avalanches is present here.
"""

import csv
import json
import numpy as np
from scipy.ndimage import map_coordinates, binary_fill_holes

if __package__:
    from .gallium import ROOT
    from .contact3d import volume
    from .contact import avalanche
else:
    from gallium import ROOT
    from contact3d import volume
    from contact import avalanche


def rays(data, nx=15, ny=9):
    m = data["model"]
    gas = data["phi"][m.wall :]
    occupied = np.zeros_like(gas)
    i, j, k = data["boundary"].T
    n = data["island"]
    weights = np.ones(len(i))
    if n:
        weights[-n:] = -1  # The isolated film is not the bulk collector.
    occupied[k - m.wall, i, j] = weights
    occupied[k - m.wall, i, m.ny - j] = weights
    occupied[binary_fill_holes(occupied > 0)] = 1
    dy = m.step
    dz = m.z[m.wall + 1] - m.z[m.wall]
    assert np.ptp(np.diff(m.z[m.wall :])) < 1e-9
    gx, gy, gz = np.gradient(gas, dy, dy, dz, axis=(1, 2, 0))
    usable = np.flatnonzero(data["free"].any(axis=0))
    starts = []
    for j in np.unique(np.rint(np.linspace(usable[0], usable[-1], ny)).astype(int)):
        valid = np.flatnonzero(data["free"][:, j])
        left, right = m.x[valid[0]], m.x[valid[-1]]
        for x in np.linspace(left + 0.12, right - 0.12, nx):
            starts.append((x, m.y[j], 0.01 * dz))
    positions = np.array(starts).T

    def at(field, q):
        return map_coordinates(
            field,
            [q[2] / dz, (q[0] - m.x[0]) / dy, (q[1] - m.y[0]) / dy],
            order=1,
            mode="nearest",
        )

    def unit(q):
        d = np.array([at(v, q) for v in (gx, gy, gz)])
        return d / np.maximum(1.0e-15, np.linalg.norm(d, axis=0))

    alive = np.ones(len(starts), dtype=bool)
    trace = [positions.copy()]
    first = positions.copy()
    first[2] = 0.0
    voltage = [at(gas, first)]
    result = []
    island_hits = 0
    ds = min(dy, dz) * 0.42
    for _ in range(round(22 / ds)):
        if not alive.any():
            break
        mid = positions + unit(positions) * ds / 2
        positions += unit(mid) * ds * alive
        p = at(gas, positions)
        owner = at(occupied, positions)
        x, y, z = positions
        stop = (z < 0) | (z > m.z[-1]) | (abs(x) >= m.x[-1]) | (abs(y) >= m.y[-1])
        arrived = (~stop) & alive
        for idx in np.flatnonzero(arrived & (owner > 0.5)):
            if len(trace) > 2:
                result.append(
                    (
                        np.array([t[:, idx] for t in trace]),
                        np.array([t[idx] for t in voltage]),
                    )
                )
        island_hits += int(np.sum(arrived & (owner < -0.5)))
        alive = arrived & (abs(owner) <= 0.5) & (p > voltage[-1])
        trace.append(positions.copy())
        voltage.append(p)
    return result, len(starts), island_hits


def screening(data, nx=15, ny=9, pressures=(20, 40, 80), gamma=0.03):
    paths, total, island = rays(data, nx, ny)
    rows = []
    for p in pressures:
        best = []
        for i, (points, volts) in enumerate(paths):
            test = avalanche(points, volts, p, gamma)
            if test and test["missing"] < 0.1:
                best.append((test["threshold"], i, test))
        if best:
            sigma, i, d = min(best)
            xyz = paths[i][0]
            ray = (
                xyz[np.linspace(0, len(xyz) - 1, min(len(xyz), 48), dtype=int)]
                .round(4)
                .tolist()
            )
            rows.append(
                dict(
                    torr=p,
                    accepted=len(best),
                    **d,
                    pC=sigma * data["area"],
                    stored_nJ=sigma**2 * data["energy_pJ"] / 1e3,
                    ray=ray,
                )
            )
    return dict(
        **{k: data[k] for k in ("area", "residual", "factor", "energy_pJ", "peakV")},
        seeds=total,
        hits=len(paths),
        islandHits=island,
        rows=rows,
    )


def survey():
    comparisons = dict(
        clear={},
        dark=dict(covered=0.5, mode="dark"),
        island=dict(covered=0.5, mode="island"),
        bridge=dict(covered=0.5, mode="bridge"),
        half=dict(covered=0.5),
        heavy=dict(covered=0.75),
        af=dict(surface="af"),
        film=dict(film=0.1),
        afFilm=dict(surface="af", film=0.1),
        gradient=dict(decay=0.65),
        reverse=dict(decay=-0.65),
        short=dict(width=2.0),
        long=dict(width=6.0),
        light=dict(mass=0.25),
        heavyDrop=dict(mass=1.0),
        lowPerm=dict(epsilon=3.8),
        highPerm=dict(epsilon=7.5),
        far=dict(radius=20.0),
        coarse=dict(step=0.25),
        fine=dict(step=0.125),
        fineHalf=dict(covered=0.5, step=0.125),
        fineHeavy=dict(covered=0.75, step=0.125),
        fineIsland=dict(covered=0.5, step=0.125, mode="island"),
        fineBridge=dict(covered=0.5, step=0.125, mode="bridge"),
    )
    result = {}
    for key, params in comparisons.items():
        settings = dict(step=0.2, mode="contact", covered=0.0) | params
        sim = volume(**settings)
        compare = screening(sim)
        result[key] = dict(params=settings, **compare)
        print(
            key,
            compare["seeds"],
            compare["hits"],
            [
                (
                    r["torr"],
                    round(r["threshold"], 3),
                    round(r["pC"], 2),
                    round(r["stored_nJ"], 2),
                    r["ray"][0],
                )
                for r in compare["rows"]
            ],
            flush=True,
        )
        if key in ("clear", "half", "island", "heavy", "fine"):
            result[key + "Dense"] = dict(
                params=settings, **screening(sim, nx=31, ny=23, pressures=(40,))
            )
        del sim
    out = ROOT / "web/public/lab"
    with (out / "metal-tracks.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "case",
                "torr",
                "sites",
                "drop_hits",
                "island_hits",
                "accepted",
                "area_mm2",
                "threshold_uC_m2",
                "total_pC",
                "electrostatic_nJ",
                "path_mm",
                "drop_V",
                "start_x_mm",
                "start_y_mm",
                "unresolved_fraction",
            ]
        )
        for key, r in result.items():
            for row in r["rows"]:
                w.writerow(
                    [
                        key,
                        row["torr"],
                        r["seeds"],
                        r["hits"],
                        r["islandHits"],
                        row["accepted"],
                        r["area"],
                        row["threshold"],
                        row["pC"],
                        row["stored_nJ"],
                        row["length"],
                        row["volts"],
                        *row["ray"][0][:2],
                        row["missing"],
                    ]
                )
    (ROOT / "web/app/gallium/tracks.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    survey()
