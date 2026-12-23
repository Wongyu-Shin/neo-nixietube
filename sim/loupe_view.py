"""Eye box, vignetting, guard and pupil sensitivities, ray tables."""

import csv
from itertools import product
import json
import numpy as np

from .loupe_eye import AM, FIELD, iris, mask, spots
from .loupe_rays import Lens, WAVE, solve, trace, angle, unit, flat, layers
from .transit_run import LAB, WEB
from .loupe_grid import checks, GAUGE, clean, save
from .loupe_motion import stops
from .loupe_roll import GAP, LIFT


def aperture(d=350.0, x=32.0, n=1.5168, depth=7.0, step=0.5):
    """Test local monotonicity of the full two-dimensional eye map."""
    limit = 24.0
    grid = np.arange(-limit, limit + 0.5 * step, step)
    a, b = np.meshgrid(grid, grid)
    samples = np.stack((a, b), axis=-1).reshape(-1, 2)
    lens = Lens()

    def aperture_map(offset, details=False):
        return trace(
            samples + offset,
            np.array([x, 0.0]),
            d,
            GAP,
            lens,
            depth,
            n,
            details=details,
        )

    u = aperture_map(0.0, True)
    keep = (u["margin"] >= 0.0) & u["ok"]
    cols = []
    for e in np.eye(2) * 0.0001:
        cols.append((aperture_map(e) - aperture_map(-e)) / 0.0002)
    J = np.stack(cols, axis=-1)[keep]
    mineig = np.linalg.eigvalsh(0.5 * (J + J.transpose(0, 2, 1)))[:, 0].min()
    return dict(
        D=d,
        radial=x,
        n=n,
        oil=depth,
        step=step,
        rays=int(keep.sum()),
        minimum=mineig,
        det=np.linalg.det(J).min(),
        skew=abs(J[:, 1, 0] - J[:, 0, 1]).max(),
    )


def zone(rows, d, ipd=64.0, pupil=4.0, rim=8):
    """Vectorized 2-D viewing map at nominal distances and pupil spacing."""
    lens = Lens()
    lift = np.array([0.0, LIFT])
    eyes = rows[:, None, :] + np.array([[-ipd / 2, 0.0], [ipd / 2, 0.0]])
    ring = iris(pupil, rim)
    point = eyes[:, :, None, None, :] + ring
    obj = FIELD[:, None, :] + lift
    cuts = []
    rays = solve(obj, point, d, GAP, lens)
    k = spots(rays["slope"], ipd, ring)

    def low(v):
        return v.reshape(len(rows), -1).min(axis=1)

    def high(v):
        return v.reshape(len(rows), -1).max(axis=1)

    def port(r):
        return low(
            np.minimum(
                10.0 - np.abs(r["inner"][..., 0]),
                4.5 - np.abs(r["inner"][..., 1] - LIFT),
            )
        )

    s = rays["slope"][:, :, :, 0, :]
    a = angle(s[:, :, 1], s[:, :, 2])
    b = angle(s[:, :, 3], s[:, :, 4])
    h = np.tan(a * 0.5) * 2 * d
    v = np.tan(b * 0.5) * 2 * d
    mount = stops(rays, lens, GAP, LIFT)
    for wave in ["C", "F"]:
        cuts.append(
            solve(FIELD + lift, eyes[:, :, None, :], d, GAP, lens, n=WAVE[wave])
        )
    both = np.logical_and.reduce(
        [
            low(r["resolved"])
            & (port(r) >= 0.085)
            & (low(stops(r, lens, GAP, LIFT)) >= 0.0)
            for r in cuts
        ]
    )
    details = dict(
        minimum=low(np.minimum(h, v)),
        margin=low(mount),
        window=port(rays),
        J=low(rays["J"]),
        aspect=high(abs(h / np.maximum(v, 1.0e-10) - 1.0)),
        seen=low(rays["resolved"]) & (low(mount) >= 0) & (port(rays) >= 0.085),
        blur=high(k["error"]),
        pairError=high(k["offset"]),
        rgb=both,
        chromatic=high(AM * angle(cuts[0]["slope"], cuts[1]["slope"])),
    )
    gate = checks(details, d)
    out = []
    for i, (x, y) in enumerate(rows):
        flag = sum(2**j * int(not value[i]) for j, value in enumerate(gate.values()))
        out.append(
            dict(
                D=d,
                ipd=ipd,
                x=x,
                y=y,
                diameter=pupil,
                rim=rim,
                flag=flag,
                **{name: clean(v[i]) for name, v in details.items()},
            )
        )
    return out


def path(d=350.0, gap=GAP, x=32.0, lens=Lens(), tx=2.0):
    eye = np.array([x, 0.0])
    point = np.array([tx, LIFT])
    r = solve(point, eye, d, gap, lens)
    va = r["channel"]
    vg = layers(unit(flat(va)))[0]
    outer = r["outer"]
    back = outer - va * 1.4
    front = back - vg * lens.guard
    y = lens.thick + lens.separation(gap)
    coords = [
        [-d, x, 0.0],
        [r["z1"], *r["first"]],
        [r["z2"], *r["second"]],
        [y - 1.4 - lens.guard, *front],
        [y - 1.4, *back],
        [y, *outer],
        [y + 2, *r["inner"]],
        [y + 9, *point],
    ]
    return np.array(coords)


def central():
    rows = []
    for d in [350, 450, 550]:
        for delta in [0.0, 2.0]:
            info = mask(GAUGE, Lens(), d, 64, 0.0, 0.0, lift=delta)
            for i, g in enumerate(GAUGE):
                rows.append(
                    dict(d=d, lift=delta, **{k: clean(v[i]) for k, v in info.items()})
                )
    save("target", rows)
    return rows


def pupils():
    rows = []
    for d, pupil, num, obs in product(
        (350.0, 450.0, 550.0), (2.0, 4.0, 6.0, 8.0), (8, 32), [(0, 0), (8, 6), (8, -6)]
    ):
        x, y = obs
        for guard in [0.0, 1.5, 3.0]:
            lens = Lens(guard=guard)
            a = mask([GAP], lens, d, 68.0, x, y, pupil, num=num, lift=LIFT)
            rows.append(
                dict(
                    d=d,
                    pupil=pupil,
                    rays=num,
                    x=x,
                    y=y,
                    guard=guard,
                    physical=lens.separation(GAP),
                    **{k: clean(v[0]) for k, v in a.items()},
                )
            )
    save("pupils", rows)


def read(name):
    with (LAB / f"metal-loupe-{name}.csv").open() as f:
        return list(csv.DictReader(f))


def summary():
    target = central()
    pupils()
    aperture_rows = [
        aperture(*p)
        for p in product(
            (350.0, 450.0, 550.0),
            (0.0, 20.0, 32.0, 44.0, 50.0),
            tuple(WAVE.values()),
            (4.8, 7.0, 9.2),
        )
    ]
    aperture_rows.append(aperture(550.0, 44.0, WAVE["F"], 9.2, 0.2))
    print("Eigenvalue", min(q["minimum"] for q in aperture_rows), flush=True)
    save("derivatives", aperture_rows)
    xx = list(range(-48, 49, 4))
    yy = list(range(36, -37, -3))
    points = np.array([[x, y] for y in yy for x in xx])
    limits = []
    regions = []
    for d in (350, 450, 550):
        values = []
        for subset in np.array_split(points, 20):
            values.extend(zone(subset, d))
        limits.extend(values)
        regions.append([q["flag"] for q in values])
        print(d, len(values), sum(q["flag"] == 0 for q in values), flush=True)
    save("box", limits)
    charts = []
    tops = []
    for name in ("field", "raised"):
        a = read(name)
        field = []
        for i in range(0, len(a), len(GAUGE)):
            group = a[i : i + len(GAUGE)]

            def pack(x):
                return [
                    int(x[k])
                    for k in "passCount path edge port spread vertical color shape".split()
                ]

            edge = max(
                [float(x["gap"]) for x in group if x["passCount"] == x["count"]],
                default=0,
            )
            tops.append(
                dict(
                    name=name,
                    f=float(group[0]["f"]),
                    curve=float(group[0]["fraction"]),
                    edge=edge,
                )
            )
            field.append([pack(r) for r in group])
        charts.append(field)
    save("stops", tops)
    data = read("sight")
    heights = [r for r in data if r["stage"] == "height"]

    def row(t):
        rows = [r for r in heights if float(r["lift"]) == t]
        return [
            t,
            min(round(float(r["clear"]), 6) for r in rows),
            min(round(float(r["flatClear"]), 6) for r in rows),
        ]

    height = [row(k) for k in np.arange(0.0, 3.1, 0.125)]
    peaks = []
    for r in data:
        if (
            r["stage"] == "stroke"
            and r["metal"] == "held"
            and float(r["d"]) == 350
            and float(r["ipd"]) == 64
            and r["eye"] == "1"
        ):
            peaks.append(
                [
                    round(float(r[key]), 5)
                    for key in "ms cx cy control vertical clear flatClear".split()
                ]
            )
    beams = []
    for r in target:
        if r["lift"] == 0.0:
            continue
        p = path(r["d"], r["gap"])
        m = path(r["d"], r["gap"], tx=-2.0)
        rays = [
            [float(b[0]), float(b[1]), float(c[0]), float(c[1])] for b, c in zip(p, m)
        ]
        tab = {
            k: r[k]
            for k in "d gap mag h v virtual blur pairError chromatic transmit".split()
        }
        beams.append(
            dict(
                **{k: round(float(v), 6) for k, v in tab.items()},
                rays=np.round(rays, 4).tolist(),
            )
        )
    stats = dict(
        sweep=charts,
        edge=[q["edge"] for q in tops],
        targets=beams,
        height=height,
        tracking=peaks,
        box=regions,
        x=xx,
        y=yy,
    )
    (WEB / "loupe-view.json").write_text(
        json.dumps(stats, allow_nan=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    summary()
