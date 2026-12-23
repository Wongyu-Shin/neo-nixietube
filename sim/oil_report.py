"""Generate prism readouts, area certificates and reproducible test tables."""

from __future__ import annotations

from itertools import product
import numpy as np
from scipy.ndimage import gaussian_filter

from .oil_light import VIEW, ERR, TOL, REF, make, variants, profile, entrance
from .oil_area import Table, SCENES, LEVELS, fit, apply, screen, continuous, TRAIN
from .oil_box import EDGES, envelope, linear_bound
from .interface import read
from .orbit_stop import bands
from .feedback_report import csvfile
from .pulse_report import write


ANGLES = np.array([72.0, 74.0, 77.0, 78.0, 80.0])
OPTIONS = [[0], [4], [3, 4], [1, 2, 4], [0, 1, 2, 4]]
# 72 degrees gives high contrast near 0.3 um. Compare it with the
# 1/2/3/4-position designs selected in screen().
FEED = 5
STEP = 0.25


def angle_scale(angle):
    out = entrance(angle)
    # Object-space area projected onto a normal cross section immediately
    # after exit, with angular refraction through the second prism facet.
    return (
        np.cos(np.deg2rad(angle))
        * np.cos(np.deg2rad(out))
        / np.cos(np.deg2rad(angle - 45))
    )


def forward():
    calc = make([REF], ANGLES, n=FEED)
    data = []
    dr = None
    for i, (key, t) in enumerate(SCENES):
        r, h = profile(key, t)
        losses = calc.table(h)[0]
        dr = r[1] - r[0]
        m = 2 * np.pi * dr * r
        u = losses @ m
        near = [bands(r, h, x) for x in LEVELS]
        area = [np.sum(np.pi * (p[:, 1] ** 2 - p[:, 0] ** 2)) for p in near]
        # Compress the blank part of the radial display. The integral always
        # uses the entire 720-ring trace.
        first, last = np.where((r > 0.50) & (r < 1.31))[0][[0, -1]]
        display = np.round(losses[:, first : last + 1], 6)
        on = make([REF], ANGLES, n=11).table(h)[0] @ m
        data.append(
            dict(
                scene=i,
                key=key,
                t=t,
                min=h.min(),
                r=r[h.argmin()],
                loss=u,
                order11=on,
                area=area,
                start=r[first],
                dr=dr,
                image=display,
            )
        )
    return data


def certificate(
    family, scene, mode, level, sign, w, c, row, raw=0.0, chord=0.0, tail=0.0
):
    # The published compact JSON rounds values to eight significant digits.
    # Use six decimal weights and a conservative, outward-rounded intercept.
    out = np.round(w, 6)
    offset = np.ceil((c + np.sum(abs(out - w)) + 2.0e-9) * 1e8) / 1e8
    offset = float("%.8g" % (offset * (1 + 2e-7) + 1.0e-9))
    estimated = apply(row["loss"], out, offset, sign)
    return dict(
        method=family,
        scene=scene,
        choice=mode,
        limit=level,
        sign=sign,
        w=out,
        b=offset,
        value=estimated,
        grid=raw,
        chord=chord,
        tail=tail,
    )


def solve():
    data = forward()
    winners = screen()
    csvfile("orbit-prism-search", winners)
    selected = [next(v for v in winners if v["k"] == k) for k in range(1, 5)]
    for q, mode in zip(selected, OPTIONS[1:], strict=True):
        if list(map(int, q["angles"].split())) != ANGLES[mode].tolist():
            raise ValueError("screening choice changed")
    print("selected", selected, flush=True)
    a = make([REF] + variants("corners"), ANGLES, n=FEED)
    samples = Table.from_loss(a)
    # Only the coarse problem uses the training mesh. Check every returned
    # set of weights on a finer grid with a curvature bound afterwards.
    ids = list(product(range(len(data)), range(len(OPTIONS)), LEVELS, (1, -1)))
    w = []
    for i, j, gap, sgn in ids:
        _, weights = fit(samples, data[i]["loss"], gap, OPTIONS[j], sgn)
        w.append(weights)
    cols = np.stack(w)
    cuts = np.array([v[2] for v in ids])
    signs = np.array([v[3] for v in ids])
    # Duplicate solutions are common at low gap and on the one-channel arm.
    joint = np.column_stack((cols, cuts, signs))
    records, idx = np.unique(joint, axis=0, return_inverse=True)
    check = continuous(a, records[:, :-2], records[:, -2], records[:, -1], step=STEP)
    grid, chord, tail, c = [z[idx] for z in check]
    print("pointwise", records.shape, flush=True)
    box = envelope(ANGLES)
    cells = []
    for j, (low, high) in enumerate(zip(EDGES[:-1], EDGES[1:])):
        for k, angle in enumerate(ANGLES):
            cells.append(
                dict(
                    angle=angle,
                    lo=low,
                    hi=high,
                    minimum=box[k, 0, j],
                    maximum=box[k, 1, j],
                )
            )
    csvfile("orbit-prism-box", cells)
    checks = []
    for j, (i, z, gap, sgn) in enumerate(ids):
        row = data[i]
        checks.append(
            certificate(
                "sample", i, z, gap, sgn, cols[j], c[j], row, grid[j], chord[j], tail[j]
            )
        )
        pos = OPTIONS[z]
        b, coef = linear_bound(box[pos], row["loss"][pos], gap, sgn)
        vec = np.zeros(len(ANGLES))
        vec[pos] = coef
        checks.append(certificate("range", i, z, gap, sgn, vec, b, row))
    summary = []
    for q in checks:
        r = q.copy()
        values = r.pop("w")
        r.update({"w" + str(int(a)): v for a, v in zip(ANGLES, values, strict=True)})
        r.update(actual=data[r["scene"]]["area"][np.where(LEVELS == r["limit"])[0][0]])
        summary.append(r)
    csvfile("orbit-prism-area", summary)
    return data, checks, selected, box


def blurred(row, channel, um=8.0, dx=0.0, px=640):
    # Shift relative to a finite detector after blurring. Pad to represent
    # the whole scene including the area outside the active square.
    pitch = VIEW / px
    xy = (np.arange(-px, px) + 0.5) * pitch
    r = np.hypot(xy[:, None], xy[None, :] - dx)
    a = np.interp(
        r,
        row["start"] + row["dr"] * np.arange(row["image"].shape[1]),
        row["image"][channel],
        left=0,
        right=0,
    )
    sigma = um * 1e-3 / pitch
    if um > 0:
        a = gaussian_filter(
            a, (sigma, sigma / angle_scale(ANGLES[channel])), mode="constant"
        )
    roi = a[px // 2 : px // 2 + px, px // 2 : px // 2 + px]
    return float(roi.max()), float(roi.sum() * pitch * pitch)


def simulate(data):
    shots = []
    for q in data:
        for j, degree in enumerate(ANGLES):
            shots.append(
                dict(
                    id=q["scene"],
                    mobile=q["key"],
                    seconds=q["t"],
                    angle=degree,
                    relativePower=1 - q["loss"][j] / VIEW**2,
                    loss=q["loss"][j],
                    fine=q["order11"][j],
                )
            )
    csvfile("orbit-prism-shots", shots)
    camera = []
    for j, um, dx in product((0, 4), (0, 8, 24), (0.0, 0.55, 0.70)):
        peak, loss = blurred(data[1], j, um, dx)
        exact = data[1]["loss"][j]
        camera.append(
            dict(
                angle=ANGLES[j],
                sigma=um,
                offset=dx,
                loss=loss,
                peak=peak,
                error=abs(loss - exact),
                shift=100 * (loss / exact - 1),
            )
        )
    csvfile("orbit-prism-camera", camera)
    return camera


def aliases(data):
    """Alternative thickness histograms fitting the same noise-free readings."""
    from scipy.optimize import linprog

    gaps = np.unique(
        np.r_[
            0.0, np.arange(20.0, 1201.0, 2.0), np.arange(1210.0, 3000.0, 10.0), 6000.0
        ]
    )
    f = make([REF], ANGLES).table(gaps)[0]
    out = []
    for scene, choice in product((1, 4), range(len(OPTIONS))):
        q = OPTIONS[choice]
        y = data[scene]["loss"][q]
        # Unused field is infinitely thick. Keep truly separate discrete patches.
        goal = -(gaps == 0).astype(float)
        x = linprog(
            goal,
            A_ub=np.ones((1, len(gaps))),
            b_ub=[VIEW**2],
            A_eq=f[q],
            b_eq=y,
            method="highs",
            options=dict(
                primal_feasibility_tolerance=1.0e-10, dual_feasibility_tolerance=1.0e-10
            ),
        )
        if not x.success:
            raise ArithmeticError("alternative mixture")
        error = abs(f[q] @ x.x - y).max()
        keep = x.x > 1.0e-12
        out.append(
            dict(
                scene=scene,
                choice=choice,
                near=x.x[0],
                gaps=gaps[keep],
                areas=x.x[keep],
                maximumError=error,
                remaining=VIEW**2 - x.x.sum(),
            )
        )
    return out


def audit_box(box, checks, n=8192):
    """Independent evaluation with direct Fresnel recursion and continuous inputs."""
    from scipy.stats import qmc
    from .interface import Experiment, power
    from .oil_box import WIDE

    points = qmc.Sobol(14, scramble=True, seed=10073).random_base2(int(np.log2(n)))
    wave, _, plasma, scatter, thick, oxide, oil, glass = [
        a + (b - a) * x for x, (a, b) in zip(points.T, WIDE)
    ]
    angle = ANGLES[None, :] + points[:, 8:13] - 0.5
    # Lots of near-zero gaps; put other points in the tail.
    gap = 10 ** (-2 + 6.6 * points[:, 13])
    e = Experiment(
        glass=glass[:, None],
        medium=oil[:, None],
        oxide=oxide[:, None],
        thickness=thick[:, None],
        plasma=plasma[:, None],
        scattering=scatter[:, None],
    )
    L = 1 - power(gap[:, None], angle, "p", wave[:, None], e)
    cells = np.searchsorted(EDGES, gap, side="right") - 1
    under = box[:, 0, cells].T - L
    over = L - box[:, 1, cells].T
    q = [d for d in checks if d["method"] == "range"]
    coef = np.array([d["w"] for d in q])
    offset = np.array([d["b"] for d in q])
    flag = np.array([d["sign"] * (gap <= d["limit"]) for d in q])
    dev = flag - offset[:, None] - coef @ L.T
    # Check all tabulated intervals, not just the independent points.
    pos = flag.shape[0]
    rhs = np.array([d["sign"] * (EDGES[1:] <= d["limit"]) for d in q])
    interval = (
        rhs
        - offset[:, None]
        - np.maximum(coef, 0.0) @ box[:, 0]
        - np.minimum(coef, 0.0) @ box[:, 1]
    )
    if interval.max() > 0 or dev.max() > 0 or max(under.max(), over.max()) > 1.0e-11:
        raise ArithmeticError("power enclosure")
    return dict(
        n=n,
        pairs=n * len(ANGLES),
        checks=n * len(q),
        boundMiss=int(((under > 1.0e-11) | (over > 1.0e-11)).sum()),
        broken=int((dev > 0).sum()),
        tested=len(EDGES[1:]) * pos,
        worst=interval.max(),
    )


def audit_grid(checks, n=256):
    from .oil_area import check_step

    table = make(variants("sobol", n), ANGLES)
    gaps = np.unique(np.r_[TRAIN, np.arange(0.0, 1700.0, 3.0) + 0.37])
    q = [d for d in checks if d["method"] == "sample"]
    coef = np.array([d["w"] for d in q])
    offset = np.array([d["b"] for d in q])
    cuts = np.array([d["limit"] for d in q])
    signs = np.array([d["sign"] for d in q])
    dev = np.stack(
        [check_step(rec, gaps, coef, cuts, signs) - offset for rec in table.table(gaps)]
    )
    return dict(
        n=n,
        gaps=len(gaps),
        tests=dev.size,
        broken=int((dev > 0).sum()),
        worst=dev.max(),
        rows=int((dev.max(axis=0) > 0).sum()),
        extraArea=max(0, dev.max()) * VIEW**2,
    )


def run():
    data, checks, best, box = solve()
    camera = simulate(data)
    alias = aliases(data)
    holdout = audit_box(box, checks)
    probe = audit_grid(checks)
    print("holdout", holdout, probe, flush=True)
    g = np.arange(0, 1501, 2.0)
    loss = make([REF], ANGLES).value(g)[0]
    gap = np.arange(0, 2401, 5.0)
    by_angle = make([REF], np.arange(70.0, 80.01, 0.25)).value(gap)[0]
    j = np.unravel_index(np.argmax(by_angle), by_angle.shape)
    peak = dict(angle=70 + 0.25 * j[0], h=gap[j[1]], power=1 - by_angle[j])
    matrix = 1 - read(g[None, :], ANGLES[:, None], "p", REF)
    equivalence = abs(matrix - loss).max()
    csvfile(
        "orbit-prism-scan",
        [
            dict(angle=angle, gap=h, loss=value, power=1 - value)
            for angle, q in zip(ANGLES, loss)
            for h, value in zip(g, q)
        ],
    )
    # Short browser records contain coefficients only; CSV includes the audit.
    bounds = [
        [
            q["method"] == "range",
            q["scene"],
            q["choice"],
            q["limit"],
            q["sign"],
            q["b"],
            *q["w"],
        ]
        for q in checks
    ]
    summary = dict(
        angles=ANGLES,
        ext=entrance(ANGLES),
        factor=angle_scale(ANGLES),
        designs=OPTIONS,
        scenes=data,
        levels=LEVELS,
        scan=loss[:, ::2],
        step=4,
        view=VIEW,
        err=ERR,
        rel=TOL,
        best=best,
        peak=peak,
        camera=camera,
        alias=alias,
        probe=probe,
        equiv=equivalence,
        holdout=holdout,
        bounds=bounds,
        close=box[:, 0, EDGES[1:] <= 10.0].min(axis=1),
    )
    write("orbit-prism", summary)


if __name__ == "__main__":
    run()
